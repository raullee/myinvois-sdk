/**
 * MyInvois code lists (subset, v1.1).
 *
 * Sourced from the LHDN MyInvois SDK published code lists
 * (https://sdk.myinvois.hasil.gov.my/codes/). This file deliberately ships the
 * subset a v0 needs to construct and validate a compliant document. The full
 * lists (MSIC 2008, classification, UoM, currency, country, state) are large and
 * versioned by LHDN; treat these constants as a starting point and verify against
 * the current published list before production filing.
 */

/** e-Invoice type codes (LHDN "e-Invoice Types"). */
export const DOCUMENT_TYPE_CODES = {
  invoice: '01',
  creditNote: '02',
  debitNote: '03',
  refundNote: '04',
  selfBilledInvoice: '11',
  selfBilledCreditNote: '12',
  selfBilledDebitNote: '13',
  selfBilledRefundNote: '14',
} as const;

export type DocumentTypeCode =
  (typeof DOCUMENT_TYPE_CODES)[keyof typeof DOCUMENT_TYPE_CODES];

/** The version of the e-Invoice type list, carried as listVersionID. */
export const INVOICE_TYPE_LIST_VERSION = '1.1';

/**
 * Tax type codes. "06" (Not Applicable) and "E" (Exemption) are the common
 * zero-tax paths for businesses not yet under SST.
 */
export const TAX_TYPE_CODES = {
  salesTax: '01',
  serviceTax: '02',
  tourismTax: '03',
  highValueGoodsTax: '04',
  salesTaxLowValueGoods: '05',
  notApplicable: '06',
  taxExemption: 'E',
} as const;

export type TaxTypeCode = (typeof TAX_TYPE_CODES)[keyof typeof TAX_TYPE_CODES];

/** Party identification scheme identifiers used in PartyIdentification. */
export const ID_SCHEMES = {
  tin: 'TIN',
  brn: 'BRN', // business registration number (SSM)
  nric: 'NRIC',
  passport: 'PASSPORT',
  army: 'ARMY',
  sst: 'SST',
  ttx: 'TTX', // tourism tax registration
} as const;

export type RegistrationIdType = 'BRN' | 'NRIC' | 'PASSPORT' | 'ARMY';

/** Malaysian state codes (LHDN "State Codes"). */
export const STATE_CODES: Record<string, string> = {
  '00': 'Not Applicable',
  '01': 'Johor',
  '02': 'Kedah',
  '03': 'Kelantan',
  '04': 'Melaka',
  '05': 'Negeri Sembilan',
  '06': 'Pahang',
  '07': 'Pulau Pinang',
  '08': 'Perak',
  '09': 'Perlis',
  '10': 'Selangor',
  '11': 'Terengganu',
  '12': 'Sabah',
  '13': 'Sarawak',
  '14': 'Wilayah Persekutuan Kuala Lumpur',
  '15': 'Wilayah Persekutuan Labuan',
  '16': 'Wilayah Persekutuan Putrajaya',
  '17': 'Not Applicable',
} as const;

/** ISO 3166-1 alpha-3; Malaysia. The full list is large; MYS is the default. */
export const DEFAULT_COUNTRY = 'MYS';

/** Sentinel LHDN uses when a registration does not apply (e.g. unregistered for SST). */
export const NOT_APPLICABLE = 'NA';

/** UN/ECE Recommendation 20 unit of measure default (C62 = "one"/unit). */
export const DEFAULT_UNIT_CODE = 'C62';

export const DEFAULT_CURRENCY = 'MYR';

/** Tax scheme id LHDN uses on the TaxScheme node (UN/ECE 5153, "Other taxes"). */
export const TAX_SCHEME_ID = 'OTH';
