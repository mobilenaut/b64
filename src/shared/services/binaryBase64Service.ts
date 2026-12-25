const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_DECODE_TABLE = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
  BASE64_DECODE_TABLE[BASE64_ALPHABET.charCodeAt(i)] = i;
}

export interface BinaryCodecOptions {
  trimWhitespace?: boolean;
}

export function normalizeBase64Whitespace(input: string): string {
  return input.replace(/\s+/g, '');
}

export function wrapBase64Lines(base64: string, lineLength = 76): string {
  if (lineLength <= 0 || base64.length <= lineLength) {
    return base64;
  }
  const lines: string[] = [];
  for (let i = 0; i < base64.length; i += lineLength) {
    lines.push(base64.slice(i, i + lineLength));
  }
  return lines.join('\n');
}

export function encodeBytesToBase64(
  bytes: Uint8Array,
  options: { wrapLines?: boolean; lineLength?: number } = {},
): string {
  const len = bytes.length;
  if (len === 0) {
    return '';
  }

  const chunks: string[] = [];
  const chunkByteLimit = 3 * 4096; // 12 KB per chunk to avoid huge string concat GC

  for (let start = 0; start < len; start += chunkByteLimit) {
    const end = Math.min(len, start + chunkByteLimit);
    let chunkOut = '';

    for (let i = start; i < end; i += 3) {
      const b0 = bytes[i];
      const hasB1 = i + 1 < len;
      const hasB2 = i + 2 < len;
      const b1 = hasB1 ? bytes[i + 1] : 0;
      const b2 = hasB2 ? bytes[i + 2] : 0;

      const triple = (b0 << 16) | (b1 << 8) | b2;
      chunkOut +=
        BASE64_ALPHABET[(triple >>> 18) & 0x3f] +
        BASE64_ALPHABET[(triple >>> 12) & 0x3f] +
        (hasB1 ? BASE64_ALPHABET[(triple >>> 6) & 0x3f] : '=') +
        (hasB2 ? BASE64_ALPHABET[triple & 0x3f] : '=');
    }

    chunks.push(chunkOut);
  }

  const encoded = chunks.join('');
  return options.wrapLines
    ? wrapBase64Lines(encoded, options.lineLength ?? 76)
    : encoded;
}

/**
 * Encodes only the leading bytes needed for a short UI preview without
 * allocating a full Base64 string for multi-megabyte files.
 */
export function encodeBytesPreviewToBase64(
  bytes: Uint8Array,
  maxChars = 120,
): string {
  if (bytes.length === 0 || maxChars <= 0) {
    return '';
  }
  const neededBytes = Math.ceil(maxChars / 4) * 3;
  const slice =
    bytes.byteLength > neededBytes ? bytes.subarray(0, neededBytes) : bytes;
  const preview = encodeBytesToBase64(slice);
  return preview.length > maxChars ? preview.slice(0, maxChars) : preview;
}

export function decodeBase64ToBytes(
  input: string,
  options: BinaryCodecOptions = {},
): Uint8Array {
  const shouldTrim = options.trimWhitespace !== false;
  const candidate = shouldTrim ? normalizeBase64Whitespace(input) : input;

  if (candidate.length === 0) {
    return new Uint8Array(0);
  }

  if (candidate.length % 4 !== 0) {
    throw new Error('Invalid Base64 payload length.');
  }

  let padCount = 0;
  if (candidate.endsWith('==')) {
    padCount = 2;
  } else if (candidate.endsWith('=')) {
    padCount = 1;
  }

  const dataLen = candidate.length - padCount;
  const outputLength = (candidate.length / 4) * 3 - padCount;
  const bytes = new Uint8Array(Math.max(0, outputLength));

  let byteIndex = 0;
  for (let i = 0; i < candidate.length; i += 4) {
    const code0 = candidate.charCodeAt(i);
    const code1 = candidate.charCodeAt(i + 1);
    const code2 = candidate.charCodeAt(i + 2);
    const code3 = candidate.charCodeAt(i + 3);

    const v0 = code0 < 128 ? BASE64_DECODE_TABLE[code0] : -1;
    const v1 = code1 < 128 ? BASE64_DECODE_TABLE[code1] : -1;
    if (v0 === -1 || v1 === -1) {
      throw new Error('Invalid Base64 character.');
    }

    const isPad2 = i + 2 >= dataLen;
    const isPad3 = i + 3 >= dataLen;

    const v2 = isPad2 ? 0 : code2 < 128 ? BASE64_DECODE_TABLE[code2] : -1;
    const v3 = isPad3 ? 0 : code3 < 128 ? BASE64_DECODE_TABLE[code3] : -1;

    if (!isPad2 && v2 === -1) {
      throw new Error(
        code2 === 61 ? 'Invalid Base64 padding.' : 'Invalid Base64 character.',
      );
    }
    if (!isPad3 && v3 === -1) {
      throw new Error(
        code3 === 61 ? 'Invalid Base64 padding.' : 'Invalid Base64 character.',
      );
    }

    const sextet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;

    bytes[byteIndex] = (sextet >>> 16) & 0xff;
    byteIndex += 1;

    if (!isPad2) {
      bytes[byteIndex] = (sextet >>> 8) & 0xff;
      byteIndex += 1;
    }
    if (!isPad3) {
      bytes[byteIndex] = sextet & 0xff;
      byteIndex += 1;
    }
  }

  return bytes;
}
