# ShopLedger Test Evidence

## Purpose

This document records the characterization evidence, fixes, regression tests, and isolated verification performed for the three ShopLedger tickets.

All tests use Node's built-in `node:test` and `node:assert` modules. Test fixtures are in-memory and do not read or write `data/db.json`.

## Verification environment

- Application: ShopLedger `0.8.4`
- Runtime: Node.js `v22.19.0`
- Test command: `node --test`
- Database: `data/db.json`
- Dependency lockfile: `package-lock.json`
- Temporary copies excluded `node_modules` during copying and installed dependencies independently.

## Ticket 1 — Invoice total and GST breakdown mismatch

### Before change

Characterization tests were added to `test/invoice.test.js` for orders modeled on `#1001`, `#1002`, `#1004`, and `#1008`.

Observed behavior:

| Order | Checkout total | Invoice total | Checkout GST | Invoice GST | Cause observed |
|---|---:|---:|---:|---:|---|
| #1001 | ₹676.90 | ₹719.80 | ₹66.90 | ₹109.80 | Invoice defaulted both lines to 18% instead of using HSN slabs |
| #1002 | ₹963.90 | ₹1,083.24 | ₹45.90 | ₹183.60 | Invoice used different GST and coupon calculations |
| #1004 | ₹2,194.50 | ₹2,378.88 | ₹104.50 | ₹403.20 | Invoice ignored the ₹150 SAVE10 cap and used 18% GST |
| #1008 | ₹590.00 | ₹590.00 | ₹90.00 | ₹90.00 | Both paths used 18% GST with no coupon |

The correct-behavior regression test failed before the fix with:

```text
109.8 !== 66.9
```

### After change

`lib/invoice.js` now reuses `pricing.computeTotals()` for invoice figures. This makes the invoice use:

- The same HSN GST slab as checkout.
- Coupon discounts before tax.
- Coupon minimum and maximum rules.
- The same subtotal, GST, rounding, and total.

Result: all 5 invoice tests passed.

```text
# tests 5
# pass 5
# fail 0
```

## Ticket 2 — Order history dates and Khata settlements

### Before change

Characterization tests in `test/orders-ledger.test.js` recorded:

- Mixed `DD/MM/YYYY` orders sorted as `[1004, 1001, 1008]` instead of newest-first `[1008, 1004, 1001]`.
- A `2022-01-01` to `2022-02-01` filter returned no matching order for the mixed-date fixture.
- Numeric settlement `500` correctly changed Meera's balance to ₹732.01.
- String settlement `"500"` corrupted `totalSettled` to `"1200500"` and balance to `-1198067.99`.
- Non-numeric settlement `"abc"` was accepted and produced an invalid balance.

The correct-behavior test failed before the fix because the actual order sequence was:

```text
[1004, 1001, 1008]
```

instead of:

```text
[1008, 1004, 1001]
```

### After change

Changes:

- `lib/dates.js` provides a chronological comparison key without changing display-format normalization.
- `lib/orders.js` uses real date keys for sorting and inclusive from/to filtering.
- `lib/ledger.js` converts valid numeric strings to numbers and rejects zero, negative, and non-numeric amounts.

Result: all 13 workshop tests passed.

```text
# tests 13
# pass 13
# fail 0
```

Verified settlement result:

```text
Input amount:       "500"
totalSettled:       1700
balance:            732.01
stored amount type: number
```

## Ticket 3 — Last sellable unit and cancellation stock restoration

### Before change

Characterization tests in `test/inventory.test.js` recorded:

- A product with sellable stock `1` rejected quantity `1` because the check used `>=`.
- A product with stock `4` and reserved `3` also rejected the remaining sellable unit.
- `inventory.reserve()` reduced stock.
- Cancelling an order did not restore stock because cancellation searched for `productId`, while order lines contain `id`, and it adjusted `reserved` rather than `stock`.

The correct-behavior test failed before the fix at the exact-quantity assertion:

```text
false !== true
```

An isolated HTTP reproduction also returned:

```text
POST /api/orders with product 6, quantity 1
HTTP 409
```

### After change

`lib/inventory.js` now:

- Rejects only quantities greater than sellable stock.
- Restores physical `stock` using the order line's `id`.
- Relies on the existing cancellation status guard to prevent duplicate restoration.

Result: all 18 workshop tests passed.

```text
# tests 18
# pass 18
# fail 0
```

Clean temporary-copy HTTP verification:

```text
Exact last-unit order:       HTTP 201
Stock after order:           0
Cancellation status:         cancelled
Stock after cancellation:    1
```

## Isolated-copy verification

For each ticket, a temporary project copy was created from the workshop folder with `node_modules` excluded. Dependencies were installed in the copy, and the application was run on an isolated port.

The final clean Ticket 3 copy passed all 18 tests and verified the order/cancellation flow over HTTP. Temporary servers were stopped after verification.

## Data-integrity checks

Checksums were recorded before fixes and compared afterward in the original workshop folder:

| File | Before SHA-256 | After SHA-256 | Result |
|---|---|---|---|
| `data/db.json` | `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09` | `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09` | Unchanged |
| `package-lock.json` | `23672FAB87C48F3B17F8668321CCECADF1DF91B74D2C7E68C702F9DE97BA18E8` | `23672FAB87C48F3B17F8668321CCECADF1DF91B74D2C7E68C702F9DE97BA18E8` | Unchanged |

## Final test summary

The final workshop test suite contains 18 passing tests covering invoice calculations, order dates, Khata settlements, inventory boundaries, and cancellation restoration.

```text
node --test

# tests 18
# pass 18
# fail 0
# cancelled 0
# skipped 0
```

## Files added or changed for the tickets

- `lib/invoice.js`
- `lib/dates.js`
- `lib/orders.js`
- `lib/ledger.js`
- `lib/inventory.js`
- `test/invoice.test.js`
- `test/orders-ledger.test.js`
- `test/inventory.test.js`
- `docs/Test_Evidence.md`
