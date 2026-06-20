/**
 * Document hashing helpers for submission.
 *
 * LHDN's document submission API takes, per document, the base64 of the raw
 * document bytes plus a SHA-256 hash (hex) of those same bytes. The hash must be
 * computed over the exact bytes you base64-encode, so both derive from one
 * canonical JSON string. Uses Web Crypto (Node 20+, Deno, browsers, workers) so
 * the SDK stays runtime-agnostic and dependency-free.
 */

import type { MyInvoisDocument } from './types.ts';

/** Canonical JSON string for a document: stable separators, no incidental whitespace. */
export function canonicalize(doc: MyInvoisDocument): string {
  return JSON.stringify(doc);
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface HashedDocument {
  /** Base64 of the canonical document bytes (the `document` field). */
  base64: string;
  /** SHA-256 hex of the same bytes (the `documentHash` field). */
  sha256Hex: string;
}

/** Produce the base64 + SHA-256 hex pair LHDN's submission API requires. */
export async function hashDocument(doc: MyInvoisDocument): Promise<HashedDocument> {
  const json = canonicalize(doc);
  const bytes = new TextEncoder().encode(json);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return { base64: toBase64(bytes), sha256Hex: toHex(digest) };
}
