/**
 * Ergonomic input model. This is the surface a developer codes against; the
 * builder in `document.ts` lowers it into the verbose UBL 2.1 JSON that LHDN
 * actually accepts. Keeping the two separate means the wire format can track
 * LHDN schema revisions without changing the API consumers write.
 */

import type {
  DocumentTypeCode,
  RegistrationIdType,
  TaxTypeCode,
} from './codes.ts';

export interface Address {
  line1: string;
  line2?: string;
  line3?: string;
  postalZone?: string;
  city: string;
  /** Two-digit LHDN state code, e.g. "14" for WP Kuala Lumpur. */
  stateCode: string;
  /** ISO 3166-1 alpha-3. Defaults to "MYS". */
  countryCode?: string;
}

export interface Party {
  /** LHDN Tax Identification Number. */
  tin: string;
  /** Secondary registration type and value (BRN/NRIC/PASSPORT/ARMY). */
  idType: RegistrationIdType;
  idValue: string;
  /** SST registration number; omit if not SST-registered (serialized as "NA"). */
  sstRegistration?: string;
  /** Tourism tax registration; omit if not registered (serialized as "NA"). */
  tourismTaxRegistration?: string;
  /** Legal/registered name. */
  name: string;
  /** 5-digit MSIC 2008 code. Required for the supplier. */
  msicCode?: string;
  /** Free-text business activity description. Required for the supplier. */
  businessActivity?: string;
  email?: string;
  /** Contact telephone in E.164 form, e.g. "+60123456789". Required by LHDN. */
  phone: string;
  address: Address;
}

export interface InvoiceLine {
  /** Line id; auto-assigned as "1", "2", ... if omitted. */
  id?: string;
  /** Product/service classification code (LHDN "Classification", listID CLASS). */
  classification: string;
  description: string;
  quantity: number;
  unitPrice: number;
  /** UN/ECE Rec 20 unit of measure. Defaults to "C62". */
  unitCode?: string;
  /** Tax type for this line. Defaults to "06" (Not Applicable). */
  taxType?: TaxTypeCode;
  /** Tax rate as a percentage (e.g. 10 for 10%). Mutually informs taxAmount. */
  taxRatePercent?: number;
  /**
   * Explicit tax amount for the line. If omitted and taxRatePercent is given,
   * it is computed from the (discounted) line amount.
   */
  taxAmount?: number;
  /** Line-level discount amount in document currency. */
  discount?: number;
  /** Reason for tax exemption; required when taxType is "E". */
  taxExemptionReason?: string;
}

export interface InvoiceInput {
  /** Supplier's own invoice/document number (becomes the codeNumber on submission). */
  id: string;
  /** Issue moment. A Date or ISO-8601 string; split into UTC date + time on the wire. */
  issueDateTime: Date | string;
  /** e-Invoice type. Defaults to "01" (Invoice). */
  typeCode?: DocumentTypeCode;
  /** Document currency (ISO 4217). Defaults to "MYR". */
  currency?: string;
  /** Exchange rate to MYR. Required by LHDN when currency is not MYR. */
  exchangeRate?: number;
  supplier: Party;
  buyer: Party;
  lines: InvoiceLine[];
  /**
   * For credit/debit/refund notes: the original e-Invoice reference(s) this
   * document adjusts. Free-form for v0; carried into BillingReference.
   */
  originalInvoiceRefs?: string[];
}

/** Per-line monetary breakdown produced by the builder. */
export interface LineComputation {
  id: string;
  lineExtensionAmount: number;
  taxableAmount: number;
  taxAmount: number;
  taxType: TaxTypeCode;
}

/** Document-level totals produced by the builder. */
export interface InvoiceTotals {
  lineExtensionAmount: number;
  taxExclusiveAmount: number;
  taxInclusiveAmount: number;
  taxAmount: number;
  payableAmount: number;
  lines: LineComputation[];
}

/**
 * The UBL-JSON value-wrapper LHDN expects: every leaf is `[{ "_": value, ...attrs }]`.
 * The index signature is widened to `string | number` so a numeric `_` (amounts,
 * rates) and string attributes (currencyID, schemeID) coexist in one leaf type.
 */
export type UblLeaf = { _: string | number; [attribute: string]: string | number };
export type UblValue = UblLeaf[];

/** A built MyInvois document, ready to be hashed and submitted. */
export interface MyInvoisDocument {
  _D: string;
  _A: string;
  _B: string;
  Invoice: Array<Record<string, unknown>>;
}

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
}
