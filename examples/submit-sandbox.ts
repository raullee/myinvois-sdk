/**
 * Sandbox submission demo. Requires LHDN preprod credentials:
 *
 *   MYINVOIS_CLIENT_ID=... MYINVOIS_CLIENT_SECRET=... \
 *     node --experimental-strip-types examples/submit-sandbox.ts
 *
 * Register at https://preprod.myinvois.hasil.gov.my to obtain an ID/secret.
 */

import { MyInvoisClient, type InvoiceInput } from '../src/index.ts';

const clientId = process.env.MYINVOIS_CLIENT_ID;
const clientSecret = process.env.MYINVOIS_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error('Set MYINVOIS_CLIENT_ID and MYINVOIS_CLIENT_SECRET first.');
  process.exit(1);
}

const client = new MyInvoisClient({
  clientId,
  clientSecret,
  environment: 'sandbox',
});

const invoice: InvoiceInput = {
  id: `INV-${Date.now()}`,
  issueDateTime: new Date(),
  supplier: {
    tin: process.env.MYINVOIS_SUPPLIER_TIN ?? 'C20000000010',
    idType: 'BRN',
    idValue: 'LLP0035183-LGN',
    name: 'Axon Avenue PLT',
    msicCode: '62010',
    businessActivity: 'Computer programming activities',
    phone: '+60123456789',
    address: { line1: 'Level 12, Menara Axon', city: 'Kuala Lumpur', stateCode: '14' },
  },
  buyer: {
    tin: 'C20000000020',
    idType: 'BRN',
    idValue: '202101000001',
    name: 'Acme Resources Sdn Bhd',
    phone: '+60198765432',
    address: { line1: '88 Jalan Ampang', city: 'Kuala Lumpur', stateCode: '14' },
  },
  lines: [
    { classification: '022', description: 'Consulting', quantity: 1, unitPrice: 1000, taxType: '06' },
  ],
};

const result = await client.submitInvoices([invoice]);
console.log('submissionUid:', result.submissionUid);
console.log('accepted:', result.acceptedDocuments);
console.log('rejected:', result.rejectedDocuments);
