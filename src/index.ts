/**
 * myinvois-sdk — thin, typed, dependency-free SDK for Malaysia's MyInvois (LHDN)
 * e-invoicing rail.
 *
 * Build a UBL 2.1 document from an ergonomic input, validate it against MyInvois
 * CTC requirements offline, hash it, and submit it to the LHDN API.
 */

export {
  buildDocument,
  computeTotals,
  money,
} from './document.ts';
export { validateInvoice } from './validate.ts';
export { hashDocument, canonicalize, type HashedDocument } from './hash.ts';
export {
  MyInvoisClient,
  MyInvoisError,
  type ClientOptions,
  type Environment,
  type SubmitResult,
} from './client.ts';
export * from './codes.ts';
export type {
  Address,
  InvoiceInput,
  InvoiceLine,
  InvoiceTotals,
  LineComputation,
  MyInvoisDocument,
  Party,
  UblValue,
  ValidationError,
  ValidationResult,
} from './types.ts';
