/* Dependency-free validation suite (node:test): structure, data, invariants. */

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = resolve(root, "public");
const html = readFileSync(resolve(publicDir, "index.html"), "utf8");

test("required files exist", () => {
  for (const file of [
    "index.html",
    "404.html",
    "favicon.svg",
    "robots.txt",
    "sitemap.xml",
    "site.webmanifest",
    "css/main.css",
    "js/config.js",
    "js/main.js",
    "data/catalog.js",
  ]) {
    assert.ok(existsSync(resolve(publicDir, file)), `public/${file} must exist`);
  }
});

test("javascript files parse", () => {
  for (const file of [
    "public/js/config.js",
    "public/js/main.js",
    "public/data/catalog.js",
    "scripts/build-data.mjs",
  ]) {
    execFileSync(process.execPath, ["--check", resolve(root, file)]);
  }
});

test("no inline scripts, styles, or handlers (strict-CSP friendly)", () => {
  for (const file of ["index.html", "404.html"]) {
    const source = readFileSync(resolve(publicDir, file), "utf8");
    const inlineScripts = [...source.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter(
      ([, attrs]) => !/type="application\/ld\+json"/.test(attrs)
    );
    assert.equal(inlineScripts.length, 0, `${file}: only JSON-LD may be inline`);
    assert.ok(!/\sstyle="/.test(source), `${file}: no style attributes`);
    assert.ok(!/\son[a-z]+="/.test(source), `${file}: no inline event handlers`);
  }
});

test("catalog data is valid and complete", () => {
  const source = readFileSync(resolve(publicDir, "data/catalog.js"), "utf8");
  const match = source.match(/window\.INFINITO_CATALOG = (\{[\s\S]*\});/);
  assert.ok(match, "catalog.js must assign window.INFINITO_CATALOG");
  const data = JSON.parse(match[1]);
  assert.ok(data.total >= 100, `expected the full catalogue, got ${data.total}`);
  assert.equal(data.apps.length, data.total, "total must match apps length");
  assert.ok(data.categories.length >= 10, "category rail must be populated");
  const names = data.apps.map((app) => app.name);
  assert.equal(new Set(names).size, names.length, "app names must be unique");
  for (const expected of ["Nextcloud", "Keycloak", "Mastodon", "Baserow", "Odoo ERP"]) {
    assert.ok(names.includes(expected), `catalogue must include ${expected}`);
  }
});

test("every internal anchor resolves to an element id", () => {
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const anchors = [...new Set([...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]))];
  const missing = anchors.filter((anchor) => !ids.has(anchor));
  assert.deepEqual(missing, [], `dangling anchors: ${missing.join(", ")}`);
});

test("script DOM targets exist in the markup", () => {
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const id of [
    "theme-toggle",
    "catalog-chips",
    "catalog-grid",
    "catalog-empty",
    "catalog-count",
    "hero-app-count",
    "store-link-top",
    "store-link-bottom",
    "store-link-cta",
    "managed-price",
    "managed-price-note",
    "footer-year",
  ]) {
    assert.ok(ids.has(id), `index.html must contain #${id}`);
  }
});

test("SEO essentials are present", () => {
  for (const needle of [
    '<meta name="description"',
    '<link rel="canonical"',
    'property="og:title"',
    'name="twitter:card"',
    'application/ld+json',
    '<link rel="manifest"',
  ]) {
    assert.ok(html.includes(needle), `index.html must contain ${needle}`);
  }
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1, "exactly one h1");
});

test("robots.txt and sitemap agree", () => {
  const robots = readFileSync(resolve(publicDir, "robots.txt"), "utf8");
  assert.match(robots, /Sitemap: https?:\/\/\S+\/sitemap\.xml/);
  const sitemap = readFileSync(resolve(publicDir, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("<loc>"), "sitemap must list at least one URL");
});

test("price formatting uses de-DE (euro after the number)", () => {
  const main = readFileSync(resolve(publicDir, "js/main.js"), "utf8");
  assert.ok(main.includes('Intl.NumberFormat("de-DE"'));
});

test("booking and store links are wired", () => {
  assert.ok(html.includes("https://cybermaster.space"), "booking link present");
  const config = readFileSync(resolve(publicDir, "js/config.js"), "utf8");
  assert.ok(config.includes("storeUrl"), "config must define storeUrl");
});
