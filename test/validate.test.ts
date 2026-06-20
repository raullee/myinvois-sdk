import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateInvoice, type InvoiceInput } from '../src/index.ts';

function base(): InvoiceInput {
  return {
    id: 'INV-1',
    issueDateTime: '2026-06-20T09:30:00Z',
    supplier: {
      tin: 'C20000000010',
      idType: 'BRN',
      idValue: 'LLP0035183-LGN',
      name: 'Axon Avenue PLT',
      msicCode: '62010',
      businessActivity: 'Computer programming',
      phone: '+60123456789',
      address: { line1: 'L12 Menara Axon', city: 'Kuala Lumpur', stateCode: '14' },
    },
    buyer: {
      tin: 'C20000000020',
      idType: 'BRN',
      idValue: '202101000001',
      name: 'Acme Sdn Bhd',
      phone: '+60198765432',
      address: { line1: '88 Jalan Ampang', city: 'Kuala Lumpur', stateCode: '14' },
    },
    lines: [{ classification: '022', description: 'Service', quantity: 1, unitPrice: 1000 }],
  };
}

test('a complete invoice is valid', () => {
  const r = validateInvoice(base());
  assert.equal(r.valid, true);
  assert.equal(r.errors.length, 0);
});

test('missing supplier MSIC is an error', () => {
  const inv = base();
  delete inv.supplier.msicCode;
  const r = validateInvoice(inv);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.path === 'supplier.msicCode'));
});

test('non-MYR currency requires an exchange rate', () => {
  const inv = base();
  inv.currency = 'USD';
  const r = validateInvoice(inv);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.path === 'exchangeRate'));

  inv.exchangeRate = 4.7;
  assert.equal(validateInvoice(inv).valid, true);
});

test('invalid state code is rejected', () => {
  const inv = base();
  inv.buyer.address.stateCode = '99';
  const r = validateInvoice(inv);
  assert.ok(r.errors.some((e) => e.path === 'buyer.address.stateCode'));
});

test('tax exemption requires a reason', () => {
  const inv = base();
  inv.lines[0]!.taxType = 'E';
  const r = validateInvoice(inv);
  assert.ok(r.errors.some((e) => e.path === 'lines[0].taxExemptionReason'));
});

test('zero lines is an error', () => {
  const inv = base();
  inv.lines = [];
  const r = validateInvoice(inv);
  assert.ok(r.errors.some((e) => e.path === 'lines'));
});

test('non-positive quantity is an error', () => {
  const inv = base();
  inv.lines[0]!.quantity = 0;
  const r = validateInvoice(inv);
  assert.ok(r.errors.some((e) => e.path === 'lines[0].quantity'));
});
