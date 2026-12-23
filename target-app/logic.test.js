import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDiscount,
  buildUserSlug,
  searchCatalog,
  splitBill,
  summarizeInvoice,
} from './logic.js';

test('splitBill divides a positive bill evenly', () => {
  const result = splitBill(100, 4);
  assert.equal(result.status, 200);
  assert.equal(result.perPerson, 25);
});

test('applyDiscount applies a standard percentage', () => {
  const result = applyDiscount(200, 10);
  assert.equal(result.status, 200);
  assert.equal(result.finalAmount, 180);
});

test('buildUserSlug normalizes plain names', () => {
  const result = buildUserSlug('Alice Smith');
  assert.equal(result.status, 200);
  assert.equal(result.slug, 'alice-smith');
});

test('buildUserSlug validates non-string input', () => {
  const result = buildUserSlug(undefined);
  assert.equal(result.status, 400);
  assert.equal(typeof result.error, 'string');
});

test('buildUserSlug validates null and empty/whitespace inputs', () => {
  for (const val of [null, '', '   ', '---', 12345]) {
    const result = buildUserSlug(val);
    assert.equal(result.status, 400);
    assert.equal(typeof result.error, 'string');
  }
});

test('summarizeInvoice totals valid items', () => {
  const result = summarizeInvoice({ items: [{ price: 10, qty: 2 }] });
  assert.equal(result.status, 200);
  assert.equal(result.subtotal, 20);
});

test('summarizeInvoice validates missing or invalid payload / items', () => {
  for (const val of [undefined, null, {}, { items: null }, { items: 'not-an-array' }, { items: [{ price: '10', qty: 2 }] }, { items: [{ price: 10, qty: -1 }] }, { value: null, name: null, items: 'not-an-array', amount: -1, percent: 150, people: 0 }]) {
    const result = summarizeInvoice(val);
    assert.equal(result.status, 400);
    assert.equal(typeof result.error, 'string');
  }
});

test('searchCatalog matches plain text', () => {
  const result = searchCatalog('Omega');
  assert.equal(result.status, 200);
  assert.equal(result.count, 1);
});

test('searchCatalog handles special characters safely and rejects non-string query', () => {
  const safe = searchCatalog('(invalid[');
  assert.equal(safe.status, 200);
  assert.equal(safe.count, 0);

  for (const val of [12345, null, undefined]) {
    const result = searchCatalog(val);
    assert.equal(result.status, 400);
    assert.equal(typeof result.error, 'string');
  }
});
