/* End-to-end suite: the page as a real browser sees it. */

import { test, expect } from "@playwright/test";

test.describe("page shell", () => {
  test("loads with title and exactly one h1", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Infinito\.Nexus/);
    await expect(page.locator("h1")).toHaveCount(1);
  });

  test("404 page is served", async ({ page }) => {
    await page.goto("/404.html");
    await expect(page).toHaveTitle(/not found/i);
    await expect(page.locator("h1")).toContainText(/does not exist/i);
  });
});

test.describe("theme toggle", () => {
  test("flips the theme and persists it across reloads", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");

    await page.locator("#theme-toggle").click();
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
  });
});

test.describe("navigation menus", () => {
  test("open on click, close on Escape and outside click", async ({ page }) => {
    await page.goto("/");
    const wrap = page.locator(".menu-wrap").first();
    const button = wrap.locator(".nav-btn");

    await button.click();
    await expect(wrap).toHaveClass(/open/);
    await expect(button).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");
    await expect(wrap).not.toHaveClass(/open/);
    await expect(button).toHaveAttribute("aria-expanded", "false");

    await button.click();
    await expect(wrap).toHaveClass(/open/);
    await page.locator("h1").click();
    await expect(wrap).not.toHaveClass(/open/);
  });

  test("only one menu is open at a time", async ({ page }) => {
    await page.goto("/");
    const wraps = page.locator(".menu-wrap");
    test.skip((await wraps.count()) < 2, "needs at least two menus");

    await wraps.nth(0).locator(".nav-btn").click();
    await wraps.nth(1).locator(".nav-btn").click();
    await expect(wraps.nth(0)).not.toHaveClass(/open/);
    await expect(wraps.nth(1)).toHaveClass(/open/);
  });
});

test.describe("application catalogue", () => {
  test("renders every app from the baked snapshot", async ({ page }) => {
    await page.goto("/");
    const total = await page.evaluate(() => window.INFINITO_CATALOG.total);
    await expect(page.locator("#catalog-grid .app-tile")).toHaveCount(total);
    await expect(page.locator("#catalog-count")).toContainText(String(total));
    await expect(page.locator("#hero-app-count")).toContainText(String(total));
  });

  test("category chips filter the grid, or degrade to counts", async ({ page }) => {
    await page.goto("/");
    const { category, filterable, total } = await page.evaluate(() => ({
      category: window.INFINITO_CATALOG.categories[0],
      filterable: window.INFINITO_CATALOG.apps.some(
        (app) => app.categories && app.categories.length
      ),
      total: window.INFINITO_CATALOG.total,
    }));

    const chip = page.locator("#catalog-chips .pill", { hasText: category.name });
    await expect(chip.locator(".pill__count")).toHaveText(String(category.n));

    if (!filterable) {
      // Snapshot has no per-app categories: chips must be inert spans, not buttons.
      await expect(chip).not.toHaveRole("button");
      return;
    }

    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#catalog-grid .app-tile")).toHaveCount(category.n);
    await expect(page.locator("#catalog-count")).toContainText(`${category.n} of`);

    await page.locator("#catalog-chips .pill", { hasText: "All applications" }).click();
    await expect(page.locator("#catalog-grid .app-tile")).toHaveCount(total);
  });
});

test.describe("store links and pricing", () => {
  test("store CTAs point at the configured store URL", async ({ page }) => {
    await page.goto("/");
    const storeUrl = await page.evaluate(() => window.INFINITO_CONFIG.storeUrl);
    for (const id of ["store-link-top", "store-link-bottom", "store-link-cta"]) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("href", storeUrl);
    }
  });

  test("price and footer year are injected", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#managed-price")).toContainText("Starts at");
    await expect(page.locator("#footer-year")).toHaveText(
      String(new Date().getFullYear())
    );
  });
});

test.describe("progressive enhancement", () => {
  test.use({ javaScriptEnabled: false });

  test("all copy is readable with JavaScript disabled", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    const sections = await page.locator("main section").count();
    expect(sections).toBeGreaterThan(3);
    await expect(page.locator("footer")).toBeVisible();
  });
});
