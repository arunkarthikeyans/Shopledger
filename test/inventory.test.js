const test = require('node:test');
const assert = require('node:assert');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1,
    sku: 'SKU-001',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    stock,
    reserved
  };
}

function routeLine(qty) {
  return {
    id: 1,
    sku: 'SKU-001',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const products = [product(1, 0)];

  assert.strictEqual(inventory.getSellableStock(products[0]), 1);
  assert.strictEqual(inventory.check(products, [routeLine(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 and accepts qty 0 with sellable stock 1', () => {
  const products = [product(1, 0)];

  assert.strictEqual(inventory.check(products, [routeLine(2)]).ok, false);
  assert.strictEqual(inventory.check(products, [routeLine(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved stock leaves one sellable unit available', () => {
  const products = [product(4, 3)];

  assert.strictEqual(inventory.getSellableStock(products[0]), 1);
  assert.strictEqual(inventory.check(products, [routeLine(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserve decreases stock and cancel restores it', () => {
  const products = [product(5, 2)];
  const db = {
    products,
    orders: [{
      id: 9001,
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLine(2)],
      total: 200
    }]
  };

  const before = { stock: products[0].stock, reserved: products[0].reserved };
  inventory.reserve(products, db.orders[0].items);
  const afterReserve = { stock: products[0].stock, reserved: products[0].reserved };
  const cancelled = orders.cancel(db, 9001, 'test cancellation');
  const afterCancel = { stock: products[0].stock, reserved: products[0].reserved };
  const secondCancel = orders.cancel(db, 9001, 'repeat cancellation');

  assert.deepStrictEqual(before, { stock: 5, reserved: 2 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.strictEqual(cancelled.ok, true);
  assert.deepStrictEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.strictEqual(secondCancel.ok, false);
  assert.deepStrictEqual({ stock: products[0].stock, reserved: products[0].reserved }, afterCancel);
});

test('exact sellable quantity is allowed and cancellation restores stock exactly once', () => {
  const products = [product(1, 0)];
  assert.strictEqual(inventory.check(products, [routeLine(1)]).ok, true);
  assert.strictEqual(inventory.check(products, [routeLine(2)]).ok, false);

  const db = {
    products,
    orders: [{
      id: 9002,
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLine(1)],
      total: 100
    }]
  };

  inventory.reserve(products, db.orders[0].items);
  assert.deepStrictEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 0, reserved: 0 });

  assert.strictEqual(orders.cancel(db, 9002, 'test cancellation').ok, true);
  assert.deepStrictEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 1, reserved: 0 });
  assert.strictEqual(orders.cancel(db, 9002, 'repeat cancellation').ok, false);
  assert.deepStrictEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 1, reserved: 0 });
});

test('duplicate product lines are counted together for stock checks', () => {
  const products = [product(2, 0)];

  assert.strictEqual(
    inventory.check(products, [routeLine(1), routeLine(1)]).ok,
    true
  );
  assert.strictEqual(
    inventory.check(products, [routeLine(1), routeLine(2)]).ok,
    false
  );
});
