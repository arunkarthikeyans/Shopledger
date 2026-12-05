# ShopLedger agent instructions

## Project overview

ShopLedger is a small Node.js/Express application for:

- POS product browsing and order placement
- Inventory and stock tracking
- Khata customer credit and settlements
- GST pricing and printable HTML invoices
- Dashboard and GST reconciliation reports

The application persists all data in `data/db.json`.

## Repository map

- `server.js` — Express setup, static files, API router mounting, invoice route
- `routes/` — HTTP handlers for products, orders, customers, and reports
- `lib/` — business logic for pricing, tax, coupons, inventory, orders, ledger, invoices, reports, dates, and persistence
- `public/` — browser UI (`index.html`, `js/app.js`, `css/style.css`)
- `config.js` — shop settings, GST slabs, coupons, and operational defaults
- `data/db.json` — seeded application data; treat as user data
- `docs/` — architecture and project documentation

## Working rules

1. Read the relevant route and library modules before changing behavior.
2. Preserve the existing CommonJS style and Node/Express conventions unless a task explicitly requests modernization.
3. Do not overwrite or reset `data/db.json` without explicit approval. Use isolated fixtures or temporary copies for tests.
4. Keep checkout and invoice totals consistent. Prefer shared pricing/tax logic over duplicated calculations.
5. Preserve existing API response shapes unless the task explicitly requires an API change.
6. Validate numeric input at the HTTP boundary and again in domain logic where financial or inventory data is affected.
7. Do not expose the configured admin key or introduce credentials into source files.
8. Avoid unrelated refactors in this legacy codebase.

## Verification

Install dependencies with:

```text
npm.cmd install
```

Start the application with:

```text
npm.cmd start
```

The default URL is `http://localhost:3000`.

The `npm test` script runs the built-in Node test suite. Ensure tests do not mutate the seeded database.

Useful read-only smoke checks include:

- `GET /api/products`
- `GET /api/orders`
- `GET /api/customers`
- `GET /api/reports/dashboard`
- `GET /api/reports/gst-reconciliation`

## High-risk areas

- `lib/invoice.js` reuses the canonical calculation path from `lib/pricing.js`.
- `lib/inventory.js` affects stock availability and cancellation behavior.
- `lib/ledger.js` affects customer balances and financial records.
- `lib/store.js` writes the entire JSON database synchronously.

Changes in these areas require focused regression coverage and an explicit summary of data-impact risks.
