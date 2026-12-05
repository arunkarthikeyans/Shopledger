# ShopLedger Codex Evidence Pack

## Submission summary

ShopLedger is a legacy Node.js/Express POS, GST invoicing, inventory, and Khata ledger application backed by a JSON database.

Three tickets were characterized, fixed with focused changes, and regression-tested without modifying the seeded database.

## Evidence index

| Artifact | Purpose |
|---|---|
| [Test_Evidence.md](./Test_Evidence.md) | Detailed before/after evidence for all three tickets |
| [architecture.svg](./architecture.svg) | Application architecture and order-placement flow |
| [invoice.test.js](../test/invoice.test.js) | Invoice characterization and regression tests |
| [orders-ledger.test.js](../test/orders-ledger.test.js) | Order date and Khata settlement tests |
| [inventory.test.js](../test/inventory.test.js) | Inventory boundary and cancellation tests |

## Ticket results

### Ticket 1 — Invoice and GST reconciliation

Before the fix, invoice calculations diverged from checkout for HSN slabs and coupons.

Examples:

- Order `#1001`: checkout ₹676.90 versus invoice ₹719.80.
- Order `#1002`: checkout ₹963.90 versus invoice ₹1,083.24.
- Order `#1004`: checkout ₹2,194.50 versus invoice ₹2,378.88.

The fix makes `lib/invoice.js` reuse `pricing.computeTotals()`, ensuring the invoice uses the same HSN GST rates, coupon cap, discount timing, rounding, and total as checkout.

Evidence: 5 invoice tests pass.

### Ticket 2 — Order history and Khata settlements

Before the fix, `DD/MM/YYYY` strings were compared lexically, causing incorrect order sorting and date filtering. String settlement amounts could also concatenate into `totalSettled` and corrupt the customer balance.

The fix adds chronological date comparison, applies it to order sorting and filtering, and normalizes settlement amounts before arithmetic.

Verified Meera settlement result:

```text
Input:          "500"
totalSettled:   1700
balance:        732.01
```

Evidence: 13 tests pass.

### Ticket 3 — Sellable stock and cancellation

Before the fix, quantity equal to sellable stock was rejected, and cancellation did not restore stock because order lines use `id` while release logic expected `productId`.

The fix allows exact sellable quantities, rejects only overselling, and restores physical stock from the order line ID. Existing cancellation idempotency prevents a second restoration.

Clean-copy HTTP evidence:

```text
POST exact last unit:       HTTP 201
Stock after order:          0
Cancellation status:        cancelled
Stock after cancellation:   1
```

Evidence: 18 tests pass.

## Final verification

Command:

```text
node --test
```

Result:

```text
# tests 18
# pass 18
# fail 0
# cancelled 0
# skipped 0
```

The tests use only `node:test`, `node:assert`, and in-memory fixtures. They do not call `lib/store.js` or access `data/db.json`.

## Isolation and reproducibility

- Temporary copies were created with `node_modules` excluded.
- Dependencies were installed only inside temporary copies.
- Temporary servers were run on isolated ports and stopped after verification.
- Bug behavior was reproduced before each fix in an isolated copy.
- Correct behavior was verified after each fix in a fresh isolated copy.

## Data-integrity proof

| File | SHA-256 before | SHA-256 after | Status |
|---|---|---|---|
| `data/db.json` | `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09` | `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09` | Unchanged |
| `package-lock.json` | `23672FAB87C48F3B17F8668321CCECADF1DF91B74D2C7E68C702F9DE97BA18E8` | `23672FAB87C48F3B17F8668321CCECADF1DF91B74D2C7E68C702F9DE97BA18E8` | Unchanged |

## Scope of implementation

Application changes were limited to:

- `lib/invoice.js`
- `lib/dates.js`
- `lib/orders.js`
- `lib/ledger.js`
- `lib/inventory.js`

Evidence tests were added under `test/`, and the two documentation artifacts are under `docs/`.

No new runtime dependencies were introduced.

## Reviewer checklist

- [x] Characterization tests were written before each fix.
- [x] Broken behavior was reproduced before changing implementation code.
- [x] Correct-behavior tests were added and initially failed.
- [x] Fixes were limited to the ticket-approved modules.
- [x] Full test suite passes.
- [x] Temporary-copy verification passes.
- [x] Temporary servers were stopped.
- [x] Seeded database and lockfile checksums are unchanged.
