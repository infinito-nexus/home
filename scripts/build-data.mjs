#!/usr/bin/env node
/* Rewrites public/data/catalog.js from a running store.
   Usage: node scripts/build-data.mjs <store-url> */

import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const baseArg = process.argv[2];
if (!baseArg) {
  console.error("Usage: node scripts/build-data.mjs <store-url>");
  process.exit(1);
}
const base = baseArg.replace(/\/+$/, "");
const outPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../public/data/catalog.js"
);

async function jsonGet(path) {
  const response = await fetch(base + path, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`GET ${path} -> HTTP ${response.status}`);
  }
  return response.json();
}

async function loadCatalog() {
  const roles = await jsonGet("/api/roles");
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new Error("/api/roles returned no applications");
  }
  const apps = roles
    .map((role) => {
      const app = {
        name: String(role.display_name || "").trim(),
        icon: (role.logo && role.logo.css_class) || null,
        categories: (role.categories || [])
          .map((category) => String(category || "").trim())
          .filter(Boolean),
      };
      if (!app.icon) delete app.icon;
      if (app.categories.length === 0) delete app.categories;
      return app;
    })
    .filter((app) => app.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  const counts = new Map();
  for (const app of apps) {
    for (const category of app.categories || []) {
      counts.set(category, (counts.get(category) || 0) + 1);
    }
  }
  const categories = Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, n]) => ({ name, n }));

  return { apps, categories, total: apps.length };
}

async function loadPrice() {
  try {
    const { items = [] } = await jsonGet("/api/marketplace/apps");
    const quotes = [];
    for (const item of items.slice(0, 12)) {
      const appId = String(item?.app_id || "").trim();
      if (!appId) continue;
      try {
        const pricing = await jsonGet(
          `/api/marketplace/apps/${encodeURIComponent(appId)}/pricing?accounts=1`
        );
        const selected = pricing?.selected;
        const total = Number(selected?.total);
        if (!Number.isFinite(total) || total <= 0) continue;
        quotes.push({
          currency: String(selected?.currency || "EUR"),
          monthly: selected?.billing_period === "yearly" ? total / 12 : total,
        });
      } catch {
        /* skip unpriced app */
      }
    }
    quotes.sort((a, b) => a.monthly - b.monthly);
    return quotes[0] || null;
  } catch {
    return null; // pricing endpoints unavailable — omit price from the bake
  }
}

const [catalog, price] = await Promise.all([loadCatalog(), loadPrice()]);
const snapshot = {
  generatedAt: new Date().toISOString().slice(0, 10),
  total: catalog.total,
  price,
  categories: catalog.categories,
  apps: catalog.apps,
};

const header =
  "/*\n" +
  " * Baked catalogue + pricing snapshot.\n" +
  " * Refresh with: npm run data:refresh -- <store-url>\n" +
  " * (see scripts/build-data.mjs)\n" +
  " */\n";
writeFileSync(
  outPath,
  header + "window.INFINITO_CATALOG = " + JSON.stringify(snapshot) + ";\n"
);

console.log(
  `Baked ${catalog.total} apps, ${catalog.categories.length} categories,` +
    ` price=${price ? `${price.monthly} ${price.currency}/month` : "n/a"} into ${outPath}`
);
