/**
 * Lowers the ergonomic `InvoiceInput` into the MyInvois UBL 2.1 JSON document.
 *
 * The shape here mirrors the LHDN sample documents: a root with namespace keys
 * (`_D`/`_A`/`_B`) and an `Invoice` array whose single element holds the UBL
 * aggregates. Every scalar is wrapped as `[{ "_": value, ...attributes }]`.
 */

import {
  DEFAULT_COUNTRY,
  DEFAULT_CURRENCY,
  DEFAULT_UNIT_CODE,
  DOCUMENT_TYPE_CODES,
  ID_SCHEMES,
  INVOICE_TYPE_LIST_VERSION,
  NOT_APPLICABLE,
  TAX_SCHEME_ID,
  TAX_TYPE_CODES,
} from './codes.ts';
import type {
  InvoiceInput,
  InvoiceTotals,
  LineComputation,
  MyInvoisDocument,
  Party,
  UblValue,
} from './types.ts';

/** Round to 2 decimals using banker's-safe half-up on the cent. */
export function money(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function v(value: string | number, attrs: Record<string, string> = {}): UblValue {
  return [{ _: value, ...attrs }];
}

function splitDateTime(input: Date | string): { date: string; time: string } {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new TypeError(`Invalid issueDateTime: ${String(input)}`);
  }
  const iso = d.toISOString(); // 2024-01-01T10:00:00.000Z
  return { date: iso.slice(0, 10), time: `${iso.slice(11, 19)}Z` };
}

/**
 * Compute per-line and document totals. Pure and exported so the same numbers
 * back both the document and any UI/preview.
 */
export function computeTotals(input: InvoiceInput): InvoiceTotals {
  const lines: LineComputation[] = input.lines.map((line, i) => {
    const gross = line.quantity * line.unitPrice;
    const lineExtensionAmount = money(gross - (line.discount ?? 0));
    const taxType = line.taxType ?? TAX_TYPE_CODES.notApplicable;
    const taxAmount = money(
      line.taxAmount ??
        (line.taxRatePercent ? lineExtensionAmount * (line.taxRatePercent / 100) : 0),
    );
    return {
      id: line.id ?? String(i + 1),
      lineExtensionAmount,
      taxableAmount: lineExtensionAmount,
      taxAmount,
      taxType,
    };
  });

  const lineExtensionAmount = money(
    lines.reduce((s, l) => s + l.lineExtensionAmount, 0),
  );
  const taxAmount = money(lines.reduce((s, l) => s + l.taxAmount, 0));
  const taxExclusiveAmount = lineExtensionAmount;
  const taxInclusiveAmount = money(taxExclusiveAmount + taxAmount);

  return {
    lineExtensionAmount,
    taxExclusiveAmount,
    taxInclusiveAmount,
    taxAmount,
    payableAmount: taxInclusiveAmount,
    lines,
  };
}

function addressLines(party: Party): unknown[] {
  return [party.address.line1, party.address.line2, party.address.line3]
    .filter((l): l is string => Boolean(l && l.trim()))
    .map((line) => ({ Line: v(line) }));
}

function partyBlock(party: Party, currency: string): Record<string, unknown> {
  const identifications: unknown[] = [
    { ID: v(party.tin, { schemeID: ID_SCHEMES.tin }) },
    { ID: v(party.idValue, { schemeID: ID_SCHEMES[party.idType.toLowerCase() as 'brn'] ?? party.idType }) },
    { ID: v(party.sstRegistration ?? NOT_APPLICABLE, { schemeID: ID_SCHEMES.sst }) },
    { ID: v(party.tourismTaxRegistration ?? NOT_APPLICABLE, { schemeID: ID_SCHEMES.ttx }) },
  ];

  const block: Record<string, unknown> = {
    PartyIdentification: identifications,
    PostalAddress: [
      {
        CityName: v(party.address.city),
        ...(party.address.postalZone ? { PostalZone: v(party.address.postalZone) } : {}),
        CountrySubentityCode: v(party.address.stateCode),
        AddressLine: addressLines(party),
        Country: [
          {
            IdentificationCode: v(party.address.countryCode ?? DEFAULT_COUNTRY, {
              listID: 'ISO3166-1',
              listAgencyID: '6',
            }),
          },
        ],
      },
    ],
    PartyLegalEntity: [{ RegistrationName: v(party.name) }],
    Contact: [
      {
        Telephone: v(party.phone),
        ...(party.email ? { ElectronicMail: v(party.email) } : {}),
      },
    ],
  };

  if (party.msicCode) {
    block.IndustryClassificationCode = v(party.msicCode, {
      name: party.businessActivity ?? '',
    });
  }
  return block;
}

function taxTotalNode(taxableAmount: number, taxAmount: number, taxType: string, currency: string) {
  return [
    {
      TaxAmount: v(taxAmount, { currencyID: currency }),
      TaxSubtotal: [
        {
          TaxableAmount: v(taxableAmount, { currencyID: currency }),
          TaxAmount: v(taxAmount, { currencyID: currency }),
          TaxCategory: [
            {
              ID: v(taxType),
              TaxScheme: [
                {
                  ID: v(TAX_SCHEME_ID, {
                    schemeID: 'UN/ECE 5153',
                    schemeAgencyID: '6',
                  }),
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

/** Build the full MyInvois document from validated input. */
export function buildDocument(input: InvoiceInput): MyInvoisDocument {
  const currency = input.currency ?? DEFAULT_CURRENCY;
  const typeCode = input.typeCode ?? DOCUMENT_TYPE_CODES.invoice;
  const { date, time } = splitDateTime(input.issueDateTime);
  const totals = computeTotals(input);

  const invoiceLines = input.lines.map((line, i) => {
    const comp = totals.lines[i]!;
    return {
      ID: v(comp.id),
      InvoicedQuantity: v(line.quantity, { unitCode: line.unitCode ?? DEFAULT_UNIT_CODE }),
      LineExtensionAmount: v(comp.lineExtensionAmount, { currencyID: currency }),
      TaxTotal: taxTotalNode(comp.taxableAmount, comp.taxAmount, comp.taxType, currency),
      Item: [
        {
          CommodityClassification: [
            { ItemClassificationCode: v(line.classification, { listID: 'CLASS' }) },
          ],
          Description: v(line.description),
        },
      ],
      Price: [{ PriceAmount: v(money(line.unitPrice), { currencyID: currency }) }],
      ItemPriceExtension: [{ Amount: v(comp.lineExtensionAmount, { currencyID: currency }) }],
    };
  });

  const invoice: Record<string, unknown> = {
    ID: v(input.id),
    IssueDate: v(date),
    IssueTime: v(time),
    InvoiceTypeCode: v(typeCode, { listVersionID: INVOICE_TYPE_LIST_VERSION }),
    DocumentCurrencyCode: v(currency),
    ...(currency !== DEFAULT_CURRENCY && input.exchangeRate
      ? {
          TaxExchangeRate: [
            {
              SourceCurrencyCode: v(currency),
              TargetCurrencyCode: v(DEFAULT_CURRENCY),
              CalculationRate: v(input.exchangeRate),
            },
          ],
        }
      : {}),
    ...(input.originalInvoiceRefs?.length
      ? {
          BillingReference: input.originalInvoiceRefs.map((ref) => ({
            InvoiceDocumentReference: [{ ID: v(ref) }],
          })),
        }
      : {}),
    AccountingSupplierParty: [{ Party: [partyBlock(input.supplier, currency)] }],
    AccountingCustomerParty: [{ Party: [partyBlock(input.buyer, currency)] }],
    TaxTotal: taxTotalNode(
      totals.taxExclusiveAmount,
      totals.taxAmount,
      input.lines[0]?.taxType ?? TAX_TYPE_CODES.notApplicable,
      currency,
    ),
    LegalMonetaryTotal: [
      {
        LineExtensionAmount: v(totals.lineExtensionAmount, { currencyID: currency }),
        TaxExclusiveAmount: v(totals.taxExclusiveAmount, { currencyID: currency }),
        TaxInclusiveAmount: v(totals.taxInclusiveAmount, { currencyID: currency }),
        PayableAmount: v(totals.payableAmount, { currencyID: currency }),
      },
    ],
    InvoiceLine: invoiceLines,
  };

  return {
    _D: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
    _A: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
    _B: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
    Invoice: [invoice],
  };
}
