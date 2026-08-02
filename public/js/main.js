/* Progressive enhancement only: theme, menus, catalogue grid, pricing. */
(function () {
  "use strict";

  var CONFIG = window.INFINITO_CONFIG || {};
  var STORE_URL = CONFIG.storeUrl || "https://infinito.nexus";
  var THEME_KEY = "infinito-homepage-theme";

  function byId(id) {
    return document.getElementById(id);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "text") node.textContent = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      node.appendChild(child);
    });
    return node;
  }

  /* ---- store links ---- */
  ["store-link-top", "store-link-bottom", "store-link-cta"].forEach(function (id) {
    var link = byId(id);
    if (link) link.setAttribute("href", STORE_URL);
  });

  /* ---- footer year ---- */
  var year = byId("footer-year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---- theme toggle ---- */
  var toggle = byId("theme-toggle");
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (toggle) toggle.textContent = theme === "dark" ? "☾ dark" : "☀ light";
  }
  var savedTheme = null;
  try {
    savedTheme = localStorage.getItem(THEME_KEY);
  } catch (e) {
    /* storage unavailable */
  }
  applyTheme(
    savedTheme === "dark" || savedTheme === "light"
      ? savedTheme
      : window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
  );
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next =
        document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* best effort */
      }
      applyTheme(next);
    });
  }

  /* ---- menus: CSS handles hover; JS adds click + aria for keyboard/touch ---- */
  var wraps = Array.prototype.slice.call(document.querySelectorAll(".menu-wrap"));
  function closeMenus(except) {
    wraps.forEach(function (wrap) {
      if (wrap !== except) {
        wrap.classList.remove("open");
        var btn = wrap.querySelector(".nav-btn");
        if (btn) btn.setAttribute("aria-expanded", "false");
      }
    });
  }
  wraps.forEach(function (wrap) {
    var btn = wrap.querySelector(".nav-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var open = !wrap.classList.contains("open");
      closeMenus(wrap);
      wrap.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });
  document.addEventListener("click", function (event) {
    if (!event.target.closest(".menu-wrap")) closeMenus(null);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenus(null);
  });

  /* ---- pricing ---- */
  function formatPrice(price) {
    try {
      // de-DE places the currency symbol after the number ("1 €", not "€1").
      return new Intl.NumberFormat("de-DE", {
        style: "currency",
        currency: price.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }).format(price.monthly);
    } catch (e) {
      return price.monthly + " " + price.currency;
    }
  }

  function renderPrice(data) {
    var target = byId("managed-price");
    var note = byId("managed-price-note");
    if (target && data.price && data.price.monthly > 0) {
      target.textContent = "Starts at " + formatPrice(data.price);
      if (note) note.hidden = false;
    }
  }

  /* ---- application catalogue ---- */
  var activeCategory = null;
  var catalog = window.INFINITO_CATALOG || null;

  function hasCategoryData(data) {
    return data.apps.some(function (app) {
      return app.categories && app.categories.length;
    });
  }

  function renderCatalog(data) {
    var grid = byId("catalog-grid");
    if (!grid || !data) return;
    var filterable = hasCategoryData(data);
    var visible = activeCategory
      ? data.apps.filter(function (app) {
          return (app.categories || []).indexOf(activeCategory) >= 0;
        })
      : data.apps;

    var count = byId("catalog-count");
    if (count) {
      count.textContent =
        (activeCategory ? visible.length + " of " + data.total : data.total) +
        " apps · single sign-on";
    }
    var heroCount = byId("hero-app-count");
    if (heroCount) heroCount.textContent = data.total + " open-source applications";
    var bottom = byId("store-link-bottom");
    if (bottom) bottom.textContent = "Browse all " + data.total + " applications in the store →";

    var chips = byId("catalog-chips");
    chips.textContent = "";
    var allChips = [{ name: "All applications", n: data.total, all: true }].concat(
      data.categories
    );
    allChips.forEach(function (category) {
      var isActive = category.all ? activeCategory === null : activeCategory === category.name;
      var chip;
      if (filterable) {
        chip = el("button", { "class": "pill", type: "button", "aria-pressed": String(isActive) });
        chip.addEventListener("click", function () {
          activeCategory = category.all ? null : category.name;
          renderCatalog(catalog);
        });
      } else {
        chip = el("span", { "class": "pill", title: "Category counts from the catalogue snapshot" });
      }
      chip.appendChild(el("span", { text: category.name }));
      chip.appendChild(el("span", { "class": "pill__count", text: String(category.n) }));
      chips.appendChild(chip);
    });

    grid.textContent = "";
    visible.forEach(function (app) {
      grid.appendChild(
        el("li", { "class": "app-tile" }, [
          el("span", { "class": "ico", "aria-hidden": "true" }, [
            el("i", { "class": app.icon || "fa-solid fa-cube", "aria-hidden": "true" })
          ]),
          el("span", { "class": "name", text: app.name })
        ])
      );
    });

    var empty = byId("catalog-empty");
    if (visible.length === 0) {
      empty.hidden = false;
      empty.textContent = "";
      empty.appendChild(
        document.createTextNode("No applications in this category right now — ")
      );
      var reset = el("button", { "class": "link-reset", type: "button", text: "show all applications" });
      reset.addEventListener("click", function () {
        activeCategory = null;
        renderCatalog(catalog);
      });
      empty.appendChild(reset);
      empty.appendChild(document.createTextNode("."));
    } else {
      empty.hidden = true;
    }
  }

  if (catalog) {
    renderCatalog(catalog);
    renderPrice(catalog);
  }

  /* ---- optional live refresh from a store deployment ---- */
  if (CONFIG.apiBase) {
    var base = String(CONFIG.apiBase).replace(/\/+$/, "");
    fetch(base + "/api/roles")
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .then(function (roles) {
        if (!Array.isArray(roles) || roles.length === 0) return;
        var apps = roles
          .map(function (role) {
            return {
              name: String(role.display_name || "").trim(),
              icon: (role.logo && role.logo.css_class) || null,
              categories: (role.categories || [])
                .map(function (category) {
                  return String(category).trim();
                })
                .filter(Boolean)
            };
          })
          .filter(function (app) {
            return app.name;
          })
          .sort(function (a, b) {
            return a.name.localeCompare(b.name);
          });
        var counts = {};
        apps.forEach(function (app) {
          app.categories.forEach(function (category) {
            counts[category] = (counts[category] || 0) + 1;
          });
        });
        catalog = {
          generatedAt: catalog && catalog.generatedAt,
          total: apps.length,
          price: catalog && catalog.price,
          categories: Object.keys(counts)
            .sort()
            .map(function (name) {
              return { name: name, n: counts[name] };
            }),
          apps: apps
        };
        activeCategory = null;
        renderCatalog(catalog);
      })
      .catch(function () {
        /* baked snapshot stays */
      });
  }
})();
