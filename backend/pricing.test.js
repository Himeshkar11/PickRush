import assert from 'node:assert/strict';
import test from 'node:test';
import { validateOrderItems } from './api.js';
import { loadPriceRecords, parsePriceFile } from './pricing.js';

test('loads matching customer and supplier prices for all catalog pack sizes', async () => {
  const { catalog, records } = await loadPriceRecords();
  assert.equal(catalog.length, 28);
  assert.equal(records.length, 36);
  assert.deepEqual(
    records.find((record) => record.productId === 'pickle-15'),
    { productId: 'pickle-15', sizeGrams: 200, customerPrice: 90, stockPrice: 55 },
  );
  assert.deepEqual(
    records.find((record) => record.productId === 'podi-12'),
    { productId: 'podi-12', sizeGrams: 250, customerPrice: 110, stockPrice: 80 },
  );
  assert.equal(records.some((record) => record.productId === 'pickle-09' && record.sizeGrams === 400), false);
});

test('parses structured prices while ignoring the legacy catalog listing', () => {
  const prices = parsePriceFile(
    '1. Mango Pickle — Telugu\npodis\npickle-01 200 80\n',
    'test prices',
  );
  assert.equal(prices.get('pickle-01:200').amount, 80);
});

test('rejects repeated product-size lines and unsupported 400g pickles', () => {
  assert.throws(
    () => parsePriceFile('pickle-01 200 80\npickle-01 200 81', 'test prices'),
    (error) => error.message.includes('duplicate'),
  );
  assert.throws(
    () => validateOrderItems([{ productId: 'pickle-09', sizeGrams: 400, quantity: 1 }]),
    (error) => error.status === 400,
  );
});
