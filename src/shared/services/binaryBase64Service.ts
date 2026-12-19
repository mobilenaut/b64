import { normalizeBase64Input } from './base64Service';

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export interface BinaryCodecOptions {
  trimWhitespace?: boolean;
}

export function encodeBytesToBase64(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    out += BASE64_ALPHABET[b0 >> 2];
    out += BASE64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    out += hasB1 ? BASE64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] : '=';
    out += hasB2 ? BASE64_ALPHABET[b2 & 0x3f] : '=';
  }

  return out;
}

export function decodeBase64ToBytes(
  input: string,
  options: BinaryCodecOptions = {},
): Uint8Array {
  const shouldTrim = options.trimWhitespace !== false;
  const candidate = shouldTrim
    ? normalizeBase64Input(input).replace(/\s+/g, '')
    : input;

  if (candidate.length === 0) {
    return new Uint8Array(0);
  }

  if (candidate.length % 4 !== 0) {
    throw new Error('Invalid Base64 payload length.');
  }

  const clean = candidate.replace(/=+$/, '');
  const padding = candidate.length - clean.length;
  if (padding > 2 || (padding > 0 && clean.includes('='))) {
    throw new Error('Invalid Base64 padding.');
  }

  if (clean.length > 0 && !/^[A-Za-z0-9+/]+$/.test(clean)) {
    throw new Error('Invalid Base64 character.');
  }

  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const chunk = clean.slice(i, i + 4);
    const vals = chunk.split('').map((ch: string) => {
      const idx = BASE64_ALPHABET.indexOf(ch);
      if (idx === -1) {
        throw new Error(`Invalid Base64 character: ${ch}`);
      }
      return idx;
    });

    bytes.push((vals[0] << 2) | (vals[1] >> 4));
    if (vals[2] !== undefined) {
      bytes.push(((vals[1] & 0x0f) << 4) | (vals[2] >> 2));
    }
    if (vals[3] !== undefined) {
      bytes.push(((vals[2] & 0x03) << 6) | vals[3]);
    }
  }

  return new Uint8Array(bytes);
}
