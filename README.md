# myinvois-sdk

A thin, typed, **dependency-free** TypeScript SDK for Malaysia's [MyInvois](https://www.hasil.gov.my/en/e-invoice/) (LHDN) e-invoicing rail.

Build a UBL 2.1 document from an ergonomic input, **validate it against MyInvois CTC requirements offline** (no signup, no network), hash it, and submit it to the LHDN API.

> **Why this exists.** MyInvois is mandated for Malaysian businesses through 2025–2026, but the open-source layer underneath it is thin. The hard part isn't the transport, it's encoding LHDN's clause, field and validation logic *correctly*. This SDK is built from the compliance side first: a practising Malaysian advocate who also ships code. It is open (MIT) so the standard belongs to the ecosystem, not to one vendor.

---

## What v0 does

- **Ergonomic input model.** Write a flat, typed `InvoiceInput`; the SDK lowers it into the verbose MyInvois UBL-JSON wire format (`[{ "_": value, ...attrs }]` leaves, namespace envelope, the lot).
- **Offline CTC validation.** `validateInvoice()` checks the mandatory fields and business rules LHDN rejects most often — TIN, registration id, supplier MSIC + business activity, valid state code, non-MYR exchange rate, tax category/exemption rules, line quantities — and returns structured `{ valid, errors, warnings }` with paths that map back to *your* input, not the UBL tree. No credentials, no round-trip.
- **Correct money + tax roll-up.** `computeTotals()` is pure and exported, so the same numbers back both the document and any preview/UI.
- **Submission-ready hashing.** `hashDocument()` returns the base64 document + SHA-256 hex pair the LHDN submission API requires, computed over one canonical byte string (Web Crypto; runtime-agnostic).
- **Thin API client.** `MyInvoisClient` does OAuth2 client-credentials login, document submission, and status lookup against the LHDN **preprod (sandbox)** or **production** endpoints, including the `onbehalfof` header for intermediaries.

## What v0 does **not** do yet (honest scope)

- No XAdES **digital signature** block (required for production submission of signed documents). The hashing primitives are here; signing is on the roadmap.
- No full **UBL 2.1 XSD** validation — `validateInvoice()` is a required-field + business-rule check, not a schema validator.
- Ships a **subset** of LHDN's code lists (state, tax type, document type, id schemes). MSIC 2008, classification, UoM, currency and country are large and versioned by LHDN; verify against the [current published lists](https://sdk.myinvois.hasil.gov.my/codes/) before production filing.
- JSON document format only (UBL XML format not emitted in v0).

This boundary is deliberate and documented so you know exactly what you're standing on.

---

## Install

```bash
git clone https://github.com/raullee/myinvois-sdk.git
cd myinvois-sdk && npm install && npm run build
```

(Not yet published to npm; clone or vendor for now.)

## Quickstart — build, validate, hash (offline)

```ts
import {
  validateInvoice,
  buildDocument,
  hashDocument,
  type InvoiceInput,
} from 'myinvois-sdk';

const invoice: InvoiceInput = {
  id: 'INV-2026-0001',
  issueDateTime: new Date(),
  supplier: {
    tin: 'C20000000010',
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

const result = validateInvoice(invoice);
if (!result.valid) throw new Error(JSON.stringify(result.errors, null, 2));

const doc = buildDocument(invoice);
const { base64, sha256Hex } = await hashDocument(doc);
```

Run the full worked example:

```bash
npm run example:validate
```

## Submit to the LHDN sandbox

```ts
import { MyInvoisClient } from 'myinvois-sdk';

const client = new MyInvoisClient({
  clientId: process.env.MYINVOIS_CLIENT_ID!,
  clientSecret: process.env.MYINVOIS_CLIENT_SECRET!,
  environment: 'sandbox', // LHDN preprod
});

const { submissionUid, acceptedDocuments, rejectedDocuments } =
  await client.submitInvoices([invoice]);
```

Register at the [MyInvois preprod portal](https://preprod.myinvois.hasil.gov.my) to obtain an ID/secret. `submitInvoices` validates every input *before* it touches the network and throws a `MyInvoisError` listing the failures.

---

## API

| Export | What it does |
| --- | --- |
| `validateInvoice(input)` | Offline CTC required-field + business-rule validation → `{ valid, errors, warnings }`. |
| `computeTotals(input)` | Pure per-line and document monetary roll-up. |
| `buildDocument(input)` | Lower the input into the MyInvois UBL-JSON document. |
| `hashDocument(doc)` | `{ base64, sha256Hex }` for submission. |
| `MyInvoisClient` | OAuth2 login, `submitInvoices`, `getSubmission`, `getDocument`. |
| `STATE_CODES`, `TAX_TYPE_CODES`, `DOCUMENT_TYPE_CODES`, … | Bundled LHDN code-list subsets. |

## Develop

```bash
npm run typecheck   # tsc --noEmit (strict, exactOptionalPropertyTypes)
npm test            # node --test (zero test deps)
npm run build       # emit dist/ (.js + .d.ts)
```

The SDK source uses `.ts` import specifiers and runs directly under Node's type-stripping in dev/test; `tsc` rewrites them to `.js` on build (`rewriteRelativeImportExtensions`). Requires Node ≥ 20 for global `fetch` and Web Crypto.

## Roadmap

1. XAdES digital signature block (production signed submission).
2. UBL XML output + XSD validation.
3. Full, versioned LHDN code lists with a refresh script.
4. Credit / debit / refund note ergonomics and self-billed flows.
5. Hosted compliance endpoint (open-core): validate a real e-invoice against the CTC schema over HTTP, no signup.

## License

MIT © Raul Lee Bhaskaran / Axon Avenue PLT. See [LICENSE](./LICENSE).

> Not affiliated with or endorsed by Lembaga Hasil Dalam Negeri (LHDN). "MyInvois" is a service of LHDN. Always validate against the official [MyInvois SDK documentation](https://sdk.myinvois.hasil.gov.my/) before production filing.
