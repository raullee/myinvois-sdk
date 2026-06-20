/**
 * Thin client for the LHDN MyInvois API: OAuth2 client-credentials login plus
 * document submission and status lookup. Uses global `fetch` (Node 20+,
 * browsers, workers). Network calls are the only impure part of the SDK;
 * everything in document.ts / validate.ts / hash.ts is pure and testable offline.
 */

import { buildDocument } from './document.ts';
import { hashDocument } from './hash.ts';
import { validateInvoice } from './validate.ts';
import type { InvoiceInput } from './types.ts';

export type Environment = 'sandbox' | 'production';

/** LHDN base URLs. "sandbox" is the LHDN preprod environment. */
const ENDPOINTS: Record<Environment, { identity: string; api: string }> = {
  sandbox: {
    identity: 'https://preprod-api.myinvois.hasil.gov.my/connect/token',
    api: 'https://preprod-api.myinvois.hasil.gov.my',
  },
  production: {
    identity: 'https://api.myinvois.hasil.gov.my/connect/token',
    api: 'https://api.myinvois.hasil.gov.my',
  },
};

export interface ClientOptions {
  clientId: string;
  clientSecret: string;
  environment?: Environment;
  /**
   * For intermediaries filing on behalf of a taxpayer: the taxpayer's TIN,
   * sent as the onbehalfof header. Omit for direct (own-TIN) submission.
   */
  onBehalfOf?: string;
  /** Override fetch (tests, proxies). Defaults to global fetch. */
  fetch?: typeof fetch;
}

export class MyInvoisError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'MyInvoisError';
    this.status = status;
    this.body = body;
  }
}

export interface SubmitResult {
  submissionUid: string;
  acceptedDocuments: Array<{ uuid: string; invoiceCodeNumber: string }>;
  rejectedDocuments: Array<{ invoiceCodeNumber: string; error: unknown }>;
}

export class MyInvoisClient {
  private readonly opts: Required<Pick<ClientOptions, 'clientId' | 'clientSecret'>> &
    ClientOptions;
  private readonly env: { identity: string; api: string };
  private readonly fetchImpl: typeof fetch;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(options: ClientOptions) {
    if (!options.clientId || !options.clientSecret)
      throw new Error('clientId and clientSecret are required.');
    this.opts = options;
    this.env = ENDPOINTS[options.environment ?? 'sandbox'];
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /** Obtain (and cache) an access token via client-credentials. */
  async login(): Promise<string> {
    if (this.token && Date.now() < this.token.expiresAt - 30_000) return this.token.value;

    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.opts.clientId,
      client_secret: this.opts.clientSecret,
      scope: 'InvoicingAPI',
    });
    const res = await this.fetchImpl(this.env.identity, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!res.ok || !json.access_token)
      throw new MyInvoisError('Login failed', res.status, json);

    this.token = {
      value: json.access_token,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    };
    return this.token.value;
  }

  private async authed(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.login();
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('Accept', 'application/json');
    if (this.opts.onBehalfOf) headers.set('onbehalfof', this.opts.onBehalfOf);
    return this.fetchImpl(`${this.env.api}${path}`, { ...init, headers });
  }

  /**
   * Validate, build, hash and submit one or more invoices in a single
   * submission. Throws on any invalid input before touching the network.
   */
  async submitInvoices(inputs: InvoiceInput[]): Promise<SubmitResult> {
    if (!inputs.length) throw new Error('At least one invoice is required.');

    const documents = await Promise.all(
      inputs.map(async (input) => {
        const result = validateInvoice(input);
        if (!result.valid)
          throw new MyInvoisError(
            `Invoice "${input.id}" failed validation: ${result.errors
              .map((e) => `${e.path}: ${e.message}`)
              .join('; ')}`,
            0,
            result.errors,
          );
        const doc = buildDocument(input);
        const { base64, sha256Hex } = await hashDocument(doc);
        return {
          format: 'JSON',
          documentHash: sha256Hex,
          codeNumber: input.id,
          document: base64,
        };
      }),
    );

    const res = await this.authed('/api/v1.0/documentsubmissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok)
      throw new MyInvoisError('Submission failed', res.status, json);

    return {
      submissionUid: String(json.submissionUid ?? ''),
      acceptedDocuments: (json.acceptedDocuments as SubmitResult['acceptedDocuments']) ?? [],
      rejectedDocuments: (json.rejectedDocuments as SubmitResult['rejectedDocuments']) ?? [],
    };
  }

  /** Poll the status of a submission. */
  async getSubmission(submissionUid: string): Promise<unknown> {
    const res = await this.authed(`/api/v1.0/documentsubmissions/${submissionUid}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new MyInvoisError('getSubmission failed', res.status, json);
    return json;
  }

  /** Fetch the validated details of a single document by its LHDN UUID. */
  async getDocument(uuid: string): Promise<unknown> {
    const res = await this.authed(`/api/v1.0/documents/${uuid}/details`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new MyInvoisError('getDocument failed', res.status, json);
    return json;
  }
}
