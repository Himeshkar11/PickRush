import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePhone, validateCustomerDetails } from './customerValidation.js';

test('normalizes phone separators and supported country or trunk prefixes', () => {
  assert.equal(normalizePhone('+91 98765-43210'), '9876543210');
  assert.equal(normalizePhone('098765 43210'), '9876543210');
  assert.equal(normalizePhone('9876543210'), '9876543210');
});

test('validates required fields and their length limits', () => {
  assert.deepEqual(validateCustomerDetails({ name: '  ', phone: '123', address: '' }), {
    name: 'Enter the customer name.',
    phone: 'Enter a 10-digit mobile number, optionally starting with +91 or 0.',
    address: 'Enter the delivery address.',
  });
  assert.equal(validateCustomerDetails({ name: ' A '.repeat(60), phone: '9876543210', address: 'ok' }).name, 'Name must be 100 characters or fewer.');
  assert.equal(validateCustomerDetails({ name: 'A', phone: '9876543210', address: 'x'.repeat(301) }).address, 'Address must be 300 characters or fewer.');
});
