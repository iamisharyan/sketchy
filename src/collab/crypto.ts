import { strFromU8, strToU8, unzlibSync, zlibSync } from 'fflate';
import type { SketchForgeDocument } from '@/types/scene';
import { migrateDocument } from '@/core/serialization/migrate';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateE2EEKey(): Promise<string> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  return toBase64Url(raw);
}

async function importAesKey(keyStr: string): Promise<CryptoKey> {
  const raw = fromBase64Url(keyStr);
  const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
  return crypto.subtle.importKey('raw', buf, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export interface EncryptedEnvelope {
  e2ee: 1;
  iv: string;
  ct: string;
}

export async function encryptJsonPayload(
  keyStr: string,
  plaintext: string,
): Promise<EncryptedEnvelope> {
  const key = await importAesKey(keyStr);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    e2ee: 1,
    iv: toBase64Url(iv),
    ct: toBase64Url(new Uint8Array(cipher)),
  };
}

export async function decryptJsonPayload(
  keyStr: string,
  env: EncryptedEnvelope,
): Promise<string> {
  const key = await importAesKey(keyStr);
  const iv = fromBase64Url(env.iv);
  const ct = fromBase64Url(env.ct);
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer;
  const ctBuf = ct.buffer.slice(ct.byteOffset, ct.byteOffset + ct.byteLength) as ArrayBuffer;
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuf }, key, ctBuf);
  return new TextDecoder().decode(plain);
}

export function compressDocumentToToken(doc: SketchForgeDocument): string {
  const json = JSON.stringify(doc);
  const compressed = zlibSync(strToU8(json), { level: 6 });
  return toBase64Url(compressed);
}

export function decompressTokenToDocument(token: string): SketchForgeDocument {
  const bytes = fromBase64Url(token);
  const raw = strFromU8(unzlibSync(bytes));
  return migrateDocument(JSON.parse(raw));
}
