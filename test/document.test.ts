import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDocument,
  canonicalize,
  computeTotals,
  hashDocument,
  type InvoiceInput,
} from '../src/index.ts';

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
    lines: [
      { classification: '022', description: 'Fixed scope', quantity: 1, unitPrice: 12000, taxType: '06' },
      {
        classification: '022',
        description: 'Monthly middleware',
        quantity: 3,
        unitPrice: 500,
        taxType: '02',
        taxRatePercent: 8,
      },
    ],
  };
}

test('totals roll up line amounts and tax', () => {
  const t = computeTotals(base());
  assert.equal(t.lineExtensionAmount, 13500); // 12000 + 1500
  assert.equal(t.taxAmount, 120); // 8% of 1500
  assert.equal(t.taxInclusiveAmount, 13620);
  assert.equal(t.payableAmount, 13620);
});

test('discount reduces the line extension amount', () => {
  const inv = base();
  inv.lines = [{ classification: '022', description: 'x', quantity: 2, unitPrice: 100, discount: 50 }];
  const t = computeTotals(inv);
  assert.equal(t.lineExtensionAmount, 150); // 200 - 50
});

test('built document has the UBL namespace envelope and one Invoice', () => {
  const doc = buildDocument(base());
  assert.ok(doc._D.includes('Invoice-2'));
  assert.equal(doc.Invoice.length, 1);
  const inv = doc.Invoice[0] as Record<string, any>;
  assert.equal(inv.InvoiceTypeCode[0]._, '01');
  assert.equal(inv.InvoiceTypeCode[0].listVersionID, '1.1');
  assert.equal(inv.DocumentCurrencyCode[0]._, 'MYR');
  assert.equal(inv.InvoiceLine.length, 2);
  assert.equal(inv.LegalMonetaryTotal[0].PayableAmount[0]._, 13620);
});

test('issue date/time is split into UTC date and time', () => {
  const inv = doc(base());
  assert.equal(inv.IssueDate[0]._, '2026-06-20');
  assert.equal(inv.IssueTime[0]._, '09:30:00Z');
});

test('non-MYR invoice carries an exchange rate node', () => {
  const inv = base();
  inv.currency = 'USD';
  inv.exchangeRate = 4.7;
  const built = doc(inv);
  assert.equal(built.TaxExchangeRate[0].CalculationRate[0]._, 4.7);
});

test('hash is stable and 64 hex chars', async () => {
  const d = buildDocument(base());
  const a = await hashDocument(d);
  const b = await hashDocument(d);
  assert.equal(a.sha256Hex, b.sha256Hex);
  assert.match(a.sha256Hex, /^[0-9a-f]{64}$/);
  // base64 decodes back to the canonical json
  assert.equal(Buffer.from(a.base64, 'base64').toString('utf8'), canonicalize(d));
});

function doc(input: InvoiceInput): Record<string, any> {
  return buildDocument(input).Invoice[0] as Record<string, any>;
}
