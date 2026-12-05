# ShopLedger

ShopLedger is a small Node.js/Express application for a wholesale and retail shop. It combines a point-of-sale catalog, inventory tracking, Khata credit ledger, GST pricing, printable invoices, and operational reports.

## Features

- Product catalog and stock availability
- Cash, UPI, and Khata order placement
- Customer credit limits and settlement recording
- HSN-based GST slabs for checkout
- Coupon validation and capped discounts
- Printable HTML tax invoices
- Order history, dashboard, inventory audit, and GST reconciliation

## Technology

- Node.js
- Express 4
- CommonJS modules
- Vanilla JavaScript browser UI
- JSON persistence in `data/db.json`

## Project structure

```text
server.js             Express application entry point
config.js             Shop settings, GST slabs, coupons, and defaults
routes/               HTTP API route handlers
lib/                  Domain logic for orders, pricing, tax, inventory, ledger, and invoices
public/               Browser UI
data/db.json          Seeded JSON application data
test/                 In-memory Node.js tests
docs/                 Architecture and evidence documentation
```

## Setup

Requirements:

- Node.js 18 or newer
- npm

Install dependencies:

```powershell
npm.cmd install
```

Start the application:

```powershell
npm.cmd start
```

Open [http://localhost:3000](http://localhost:3000).

## Tests

Run the complete test suite:

```powershell
node --test
```

The tests use Node's built-in `node:test` and `node:assert` modules. Fixtures are in memory; tests do not read or write `data/db.json`.

## API smoke checks

```text
GET  /api/products
GET  /api/orders
GET  /api/customers
GET  /api/reports/dashboard
GET  /api/reports/gst-reconciliation
POST /api/pricing/preview
```

Printable invoices are available at:

```text
GET /orders/:id/invoice
```

## Completed tickets

### Invoice totals and GST

Invoice figures now reuse the checkout calculation in `lib/pricing.js`. This keeps HSN GST slabs, coupon caps, discount timing, rounding, subtotal, tax, and total consistent between checkout and the printable invoice.

### Order history and Khata settlements

Order sorting and date filters now use real calendar comparison keys for stored `DD/MM/YYYY` dates and date-picker `YYYY-MM-DD` values. Settlement amounts are normalized to numbers, and zero, negative, and non-numeric amounts are rejected.

### Inventory and cancellation

Orders may consume exactly the remaining sellable quantity but cannot oversell. Cancelling an order restores its committed quantities to physical stock, and the existing cancellation guard prevents restoring stock twice.

## Data and safety notes

- `data/db.json` is the application database and should be backed up before manual changes.
- The application reads and writes the complete JSON file synchronously.
- Tests must use in-memory fixtures or isolated copies.
- Do not commit credentials or replace the configured admin key with a real secret.
- The current `npm test` script is a placeholder; use `node --test` directly.

## Documentation

- [Architecture diagram](docs/architecture.svg)
- [Detailed test evidence](docs/Test_Evidence.md)
- [Codex evidence pack](docs/Codex_Evidence_Pack.md)
- [Agent instructions](AGENTS.md)
