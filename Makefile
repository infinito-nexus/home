# Infinito.Nexus homepage — developer entry points.

.PHONY: help serve test test-e2e data-refresh

help:
	@echo "serve         Serve public/ at http://localhost:8080"
	@echo "test          Run the validation suite"
	@echo "test-e2e      Run the Playwright end-to-end suite"
	@echo "data-refresh  Re-bake catalogue+pricing: make data-refresh STORE_URL=http://localhost:3000"

serve:
	@python3 -m http.server 8080 --directory public

test:
	@node --test tests/validate.mjs

test-e2e:
	@npx playwright test

data-refresh:
	@test -n "$(STORE_URL)" || (echo "Usage: make data-refresh STORE_URL=<store-url>" && exit 1)
	@node scripts/build-data.mjs "$(STORE_URL)"
