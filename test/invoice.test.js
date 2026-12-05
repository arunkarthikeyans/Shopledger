const test = require('node:test');
const assert = require('node:assert');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, price, qty, hsn) {
  return {
    name,
    sku,
    price,
    qty,
    hsn,
    // Existing checkout order lines do not persist gstRate; keep the field
    // present but undefined to characterize the current invoice fallback.
    gstRate: undefined
  };
}

function calculate(items, coupon) {
  const order = { items, coupon };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(items, coupon);
  return { invoiceFigures, checkoutFigures };
}

function summary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    total: figures.total,
    gstPercents: figures.rows
      ? figures.rows.map((row) => row.gstPercent)
      : figures.lines.map((lineItem) => lineItem.gstPercent)
  };
}

test('CURRENT BEHAVIOUR: invoice figures for order #1001 use checkout HSN GST rates', () => {
  const items = [
    line('Assam CTC Masala Chai 250g', 'BEV-001', 140, 2, '0902'),
    line('Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713')
  ];
  const { invoiceFigures, checkoutFigures } = calculate(items, '');

  assert.deepStrictEqual(summary(invoiceFigures), {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    total: 676.9,
    gstPercents: [18, 5]
  });
  assert.deepStrictEqual(summary(checkoutFigures), {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    total: 676.9,
    gstPercents: [18, 5]
  });
});

test('CURRENT BEHAVIOUR: invoice figures for order #1002 calculate SAVE10 before GST', () => {
  const items = [
    line('Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006'),
    line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512')
  ];
  const { invoiceFigures, checkoutFigures } = calculate(items, 'SAVE10');

  assert.deepStrictEqual(summary(invoiceFigures), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9,
    gstPercents: [5, 5]
  });
  assert.deepStrictEqual(summary(checkoutFigures), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9,
    gstPercents: [5, 5]
  });
});

test('CURRENT BEHAVIOUR: invoice figures for order #1004 apply the SAVE10 cap', () => {
  const items = [
    line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508')
  ];
  const { invoiceFigures, checkoutFigures } = calculate(items, 'SAVE10');

  assert.deepStrictEqual(summary(invoiceFigures), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
    gstPercents: [5]
  });
  assert.deepStrictEqual(summary(checkoutFigures), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
    gstPercents: [5]
  });
});

test('CURRENT BEHAVIOUR: invoice and checkout figures agree for order #1008 at 18% GST', () => {
  const items = [
    line('Assam CTC Masala Chai 250g', 'BEV-001', 140, 1, '0902'),
    line('Kokum Sherbet Concentrate 750ml', 'BEV-003', 180, 2, '2106')
  ];
  const { invoiceFigures, checkoutFigures } = calculate(items, '');

  assert.deepStrictEqual(summary(invoiceFigures), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590,
    gstPercents: [18, 18]
  });
  assert.deepStrictEqual(summary(checkoutFigures), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590,
    gstPercents: [18, 18]
  });
});

test('invoice matches checkout totals, HSN GST, and capped coupon discount', () => {
  const cases = [
    {
      items: [
        line('Assam CTC Masala Chai 250g', 'BEV-001', 140, 2, '0902'),
        line('Unpolished Toor Dal 1kg', 'GRN-002', 165, 2, '0713')
      ],
      coupon: ''
    },
    {
      items: [
        line('Indrayani Basmati Rice 5kg', 'GRN-001', 640, 1, '1006'),
        line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', 190, 2, '1512')
      ],
      coupon: 'SAVE10'
    },
    {
      items: [
        line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', 1120, 2, '1508')
      ],
      coupon: 'SAVE10'
    }
  ];

  for (const currentCase of cases) {
    const { invoiceFigures, checkoutFigures } = calculate(currentCase.items, currentCase.coupon);
    assert.deepStrictEqual(invoiceFigures.subtotal, checkoutFigures.subtotal);
    assert.deepStrictEqual(invoiceFigures.discount, checkoutFigures.discount);
    assert.deepStrictEqual(invoiceFigures.tax, checkoutFigures.tax);
    assert.deepStrictEqual(invoiceFigures.total, checkoutFigures.total);
    assert.deepStrictEqual(
      invoiceFigures.rows.map((row) => row.gstPercent),
      checkoutFigures.lines.map((lineItem) => lineItem.gstPercent)
    );
  }
});
