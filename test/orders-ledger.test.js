const test = require('node:test');
const assert = require('node:assert');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderDb());

  assert.deepStrictEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list date filters use real calendar dates', () => {
  const db = orderDb();

  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01' }).map((order) => order.id),
    [1008, 1004]
  );
  assert.deepStrictEqual(
    orders.list(db, { to: '2022-02-01' }).map((order) => order.id),
    [1004, 1001]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2021-12-29', to: '2022-02-01' }).map((order) => order.id),
    [1004]
  );
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates to DD/MM/YYYY', () => {
  assert.strictEqual(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.strictEqual(dates.normalizeDateKey('2022-01-05'), '05/01/2022');
  assert.strictEqual(dates.normalizeDateKey(''), '');
  assert.strictEqual(dates.normalizeDateKey(null), '');
  assert.strictEqual(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 updates Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(db.customers[0].totalSettled, 1700);
  assert.strictEqual(db.customers[0].balance, 732.01);
  assert.strictEqual(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement of 500 is treated as a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(db.customers[0].totalSettled, 1700);
  assert.strictEqual(db.customers[0].balance, 732.01);
  assert.strictEqual(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative numeric settlements are rejected', () => {
  for (const amount of [0, -5]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without corrupting the balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc', 'upi', '');

  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.customers[0].balance, 1232.01);
  assert.strictEqual(db.settlements.length, 0);
});

test('orders sort newest first, filter by real date, and coerce valid settlements to numbers', () => {
  const db = orderDb();
  const sorted = orders.list(db);
  const filtered = orders.list(db, { from: '2022-01-01', to: '2022-02-01' });

  assert.deepStrictEqual(sorted.map((order) => order.id), [1008, 1004, 1001]);
  assert.deepStrictEqual(filtered.map((order) => order.id), [1004]);

  const customerData = customerDb();
  const settlement = ledger.recordSettlement(customerData, 1, '500', 'upi', '');

  assert.strictEqual(settlement.ok, true);
  assert.strictEqual(customerData.customers[0].totalSettled, 1700);
  assert.strictEqual(customerData.customers[0].balance, 732.01);
  assert.strictEqual(customerData.settlements[0].amount, 500);

  for (const amount of [0, -5, 'abc']) {
    const invalidData = customerDb();
    const invalid = ledger.recordSettlement(invalidData, 1, amount, 'upi', '');

    assert.strictEqual(invalid.ok, false);
    assert.strictEqual(invalidData.customers[0].totalSettled, 1200);
    assert.strictEqual(invalidData.settlements.length, 0);
  }
});
