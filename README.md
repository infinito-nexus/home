# Infinito.Nexus Homepage

The customer-facing marketing homepage for **Infinito.Nexus** — a static site
that informs and sells. It is separate from the GUI: the GUI is the app for
buying and deploying; this site is for customers and information.

By Alejandro Roman Ibanez
([@AlejandroRomanIbanez](https://github.com/AlejandroRomanIbanez) ·
<romanibanez.alex@gmail.com>)

## Quick start

```sh
make serve        # http://localhost:8080          (or: npm run serve)
make test         # validation suite               (or: npm test)
make test-e2e     # Playwright end-to-end suite    (or: npm run test:e2e)
```

The e2e suite needs a one-time setup:

```sh
npm install
npx playwright install chromium
```

## Architecture

A framework-free static site, built for longevity and strict security headers.
The deployed site has **zero runtime dependencies** — no build step, no npm
packages in production, nothing to rot. Playwright is a dev-only dependency
for testing.

```
public/                    ← the deployable web root
├── index.html             all copy as semantic HTML (SEO, works without JS)
├── 404.html               error page
├── css/main.css           design tokens (light/dark via [data-theme]) + components
├── js/config.js           per-deployment settings (store URL, optional live API)
├── js/main.js             progressive enhancement: theme, menus, catalogue, pricing
├── data/catalog.js        baked snapshot: apps, categories, "starts at" price
└── favicon.svg · robots.txt · sitemap.xml · site.webmanifest

scripts/build-data.mjs     re-bakes data/catalog.js from a running store
tests/validate.mjs         dependency-free validation suite (node:test)
tests/e2e/                 Playwright end-to-end tests (real browser)
deploy/nginx.conf.example  hardened NGINX block (CSP, caching, gzip)
.github/workflows/ci.yml   validation + e2e on every push/PR
```

### Principles

- **Content in HTML, not JS** — every section is server-delivered markup;
  JavaScript only enhances (theme toggle, menu a11y, catalogue filters,
  price injection). The site degrades gracefully with JS off.
- **Strict-CSP ready** — zero inline scripts/styles/event handlers (enforced
  by the test suite); `script-src 'self'` works out of the box.
- **Truthful data** — the catalogue and the "Starts at" price come from the
  store's own APIs, baked at build time, so marketing never contradicts
  checkout.

## Testing

Two layers, both run in CI:

- **Validation** (`npm test`) — dependency-free `node:test` suite checking
  file structure, CSP invariants, catalogue data integrity, SEO essentials,
  and that every DOM id the JavaScript targets exists in the markup.
- **End-to-end** (`npm run test:e2e`) — Playwright drives a real Chromium
  against the served site: theme toggle persistence, keyboard/mouse menu
  behavior, catalogue rendering and category filters, store links, injected
  pricing, and a no-JavaScript pass proving the content still reads.

## Refresh the catalogue & pricing

Against any running store (the local dev stack works — its web app proxies
`/api`):

```sh
make data-refresh STORE_URL=http://localhost:3000
# or: npm run data:refresh -- https://store.infinito.nexus
```

This bakes app names, icons, per-app categories (which power the filter
chips) and the lowest per-user monthly price into `public/data/catalog.js`.
Alternatively set `apiBase` in `public/js/config.js` and the page loads the
live catalogue on every visit, falling back to the baked snapshot offline.

## Configure per deployment

- `public/js/config.js` — `storeUrl` (target of every "Open the store" CTA),
  optional `apiBase`.
- `public/index.html` — update `<link rel="canonical">`, `og:url`, `og:image`
  and the JSON-LD URLs to the final domain.
- `public/robots.txt` + `public/sitemap.xml` — same domain.
- Optional: drop a `brand-logo.png` into `public/` and swap the
  `.brand-logo .fallback` spans for `<img src="brand-logo.png" alt="">`.
- FontAwesome (application icons) loads from cdnjs by default; self-host it
  and update the `<link>` in `index.html` to remove the only external
  dependency (the example NGINX CSP anticipates both setups).

## Deploy

Serve `public/` with any static web server. For Infinito.Nexus
infrastructure, the **NGINX HTML Server** role fits;
`deploy/nginx.conf.example` provides a hardened server block with security
headers (CSP, X-Frame-Options, Referrer-Policy), caching and gzip.
