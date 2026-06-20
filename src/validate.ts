/**
 * MyInvois CTC validation, offline.
 *
 * This is an honest required-field + business-rule validator for the document
 * model, not a full UBL XSD validation. It catches the mandatory-field and
 * structural failures LHDN rejects most often, so a caller can fail fast before
 * spending an API round-trip. The error `path` mirrors the input shape, not the
 * UBL wire path, so messages map back to the code a developer wrote.
 */

import { STATE_CODES, TAX_TYPE_CODES } from './codes.ts';
import type { InvoiceInput, Party, ValidationError, ValidationResult } from './types.ts';

const TAX_TYPES = new Set<string>(Object.values(TAX_TYPE_CODES));
const ID_TYPES = new Set(['BRN', 'NRIC', 'PASSPORT', 'ARMY']);

function validateParty(
  party: Party,
  role: 'supplier' | 'buyer',
  errors: ValidationError[],
  warnings: ValidationError[],
): void {
  const p = role;
  if (!party.tin?.trim()) errors.push({ path: `${p}.tin`, message: 'TIN is required.' });
  if (!party.idValue?.trim())
    errors.push({ path: `${p}.idValue`, message: 'Registration id value is required.' });
  if (!ID_TYPES.has(party.idType))
    errors.push({
      path: `${p}.idType`,
      message: `idType must be one of BRN, NRIC, PASSPORT, ARMY (got "${party.idType}").`,
    });
  if (!party.name?.trim())
    errors.push({ path: `${p}.name`, message: 'Registered name is required.' });
  if (!party.phone?.trim())
    errors.push({ path: `${p}.phone`, message: 'Contact telephone is required.' });
  else if (!/^\+?\d[\d\s-]{6,}$/.test(party.phone))
    warnings.push({
      path: `${p}.phone`,
      message: 'Telephone should be in international form, e.g. "+60123456789".',
    });

  const addr = party.address;
  if (!addr) {
    errors.push({ path: `${p}.address`, message: 'Address is required.' });
  } else {
    if (!addr.line1?.trim())
      errors.push({ path: `${p}.address.line1`, message: 'Address line 1 is required.' });
    if (!addr.city?.trim())
      errors.push({ path: `${p}.address.city`, message: 'City is required.' });
    if (!addr.stateCode || !(addr.stateCode in STATE_CODES))
      errors.push({
        path: `${p}.address.stateCode`,
        message: `stateCode must be a valid LHDN state code (got "${addr.stateCode}").`,
      });
  }

  // Supplier-only mandatory fields.
  if (role === 'supplier') {
    if (!party.msicCode?.trim())
      errors.push({ path: 'supplier.msicCode', message: 'Supplier MSIC code is required.' });
    else if (!/^\d{5}$/.test(party.msicCode))
      warnings.push({
        path: 'supplier.msicCode',
        message: 'MSIC code is normally a 5-digit MSIC 2008 code.',
      });
    if (!party.businessActivity?.trim())
      errors.push({
        path: 'supplier.businessActivity',
        message: 'Supplier business activity description is required.',
      });
  }
}

/** Validate an invoice input against MyInvois CTC requirements. */
export function validateInvoice(input: InvoiceInput): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  if (!input.id?.trim()) errors.push({ path: 'id', message: 'Invoice id is required.' });
  if (!input.issueDateTime)
    errors.push({ path: 'issueDateTime', message: 'issueDateTime is required.' });
  else if (Number.isNaN(new Date(input.issueDateTime).getTime()))
    errors.push({ path: 'issueDateTime', message: 'issueDateTime is not a valid date/time.' });

  const currency = input.currency ?? 'MYR';
  if (currency !== 'MYR' && !input.exchangeRate)
    errors.push({
      path: 'exchangeRate',
      message: `exchangeRate to MYR is required when currency is "${currency}".`,
    });

  if (!input.supplier) errors.push({ path: 'supplier', message: 'Supplier is required.' });
  else validateParty(input.supplier, 'supplier', errors, warnings);
  if (!input.buyer) errors.push({ path: 'buyer', message: 'Buyer is required.' });
  else validateParty(input.buyer, 'buyer', errors, warnings);

  if (!input.lines?.length) {
    errors.push({ path: 'lines', message: 'At least one invoice line is required.' });
  } else {
    input.lines.forEach((line, i) => {
      const path = `lines[${i}]`;
      if (!line.classification?.trim())
        errors.push({ path: `${path}.classification`, message: 'Classification code is required.' });
      if (!line.description?.trim())
        errors.push({ path: `${path}.description`, message: 'Description is required.' });
      if (!(line.quantity > 0))
        errors.push({ path: `${path}.quantity`, message: 'Quantity must be greater than 0.' });
      if (!(line.unitPrice >= 0))
        errors.push({ path: `${path}.unitPrice`, message: 'Unit price must be 0 or greater.' });
      if (line.taxType && !TAX_TYPES.has(line.taxType))
        errors.push({ path: `${path}.taxType`, message: `Unknown tax type "${line.taxType}".` });
      if (line.taxType === TAX_TYPE_CODES.taxExemption && !line.taxExemptionReason?.trim())
        errors.push({
          path: `${path}.taxExemptionReason`,
          message: 'Tax exemption reason is required when taxType is "E".',
        });
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}
