/**
 * Offline demo: build + validate + hash a real e-invoice with zero credentials
 * and zero network. This is the "validate against the CTC requirements in real
 * time, no signup" path. Run: `npm run example:validate`.
 */

import {
  buildDocument,
  computeTotals,
  hashDocument,
  validateInvoice,
  type InvoiceInput,
} from '../src/index.ts';

const invoice: InvoiceInput = {
  id: 'INV-2026-0001',
  issueDateTime: '2026-06-20T09:30:00Z',
  currency: 'MYR',
  supplier: {
    tin: 'C20000000010',
    idType: 'BRN',
    idValue: 'LLP0035183-LGN', // Axon Avenue PLT
    name: 'Axon Avenue PLT',
    msicCode: '62010',
    businessActivity: 'Computer programming activities',
    phone: '+60123456789',
    email: 'hello@axonavenue.com',
    address: {
      line1: 'Level 12, Menara Axon',
      city: 'Kuala Lumpur',
      postalZone: '50000',
      stateCode: '14',
    },
  },
  buyer: {
    tin: 'C20000000020',
    idType: 'BRN',
    idValue: '202101000001',
    name: 'Acme Resources Sdn Bhd',
    phone: '+60198765432',
    address: {
      line1: '88 Jalan Ampang',
      city: 'Kuala Lumpur',
      postalZone: '50450',
      stateCode: '14',
    },
  },
  lines: [
    {
      classification: '022', // services
      description: 'AI compliance integration — fixed scope',
      quantity: 1,
      unitPrice: 12000.0,
      taxType: '06', // not applicable
    },
    {
      classification: '022',
      description: 'Monthly hosted MyInvois middleware',
      quantity: 3,
      unitPrice: 500.0,
      taxType: '02', // service tax
      taxRatePercent: 8,
    },
  ],
};

const result = validateInvoice(invoice);
console.log('valid:', result.valid);
if (result.errors.length) console.log('errors:', result.errors);
if (result.warnings.length) console.log('warnings:', result.warnings);

const totals = computeTotals(invoice);
console.log('totals:', totals);

const doc = buildDocument(invoice);
const { base64, sha256Hex } = await hashDocument(doc);
console.log('documentHash (sha256):', sha256Hex);
console.log('base64 length:', base64.length);
console.log('\nUBL document:\n', JSON.stringify(doc, null, 2));
