import {
  decodeBase64ToBytes,
  encodeBytesToBase64,
  normalizeBase64Whitespace,
} from './binaryBase64Service';

export interface Base64DecodeResult {
  valid: boolean;
  decodedText?: string;
  byteLength?: number;
  error?: string;
}

const BASE64_CLEAN_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const hasValidContinuations = (
  bytes: Uint8Array,
  start: number,
  count: number,
): boolean => {
  if (start + count >= bytes.length) {
    return false;
  }
  for (let offset = 1; offset <= count; offset += 1) {
    if ((bytes[start + offset] & 0xc0) !== 0x80) {
      return false;
    }
  }
  return true;
};

const encodeUtf8Bytes = (text: string): Uint8Array => {
  const bytes: number[] = [];

  for (let i = 0; i < text.length; i += 1) {
    let codePoint = text.charCodeAt(i);

    if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < text.length) {
      const nextCode = text.charCodeAt(i + 1);
      if (nextCode >= 0xdc00 && nextCode <= 0xdfff) {
        codePoint =
          0x10000 + ((codePoint - 0xd800) << 10) + (nextCode - 0xdc00);
        i += 1;
      }
    }

    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }

  return new Uint8Array(bytes);
};

const decodeUtf8Bytes = (bytes: Uint8Array): string | null => {
  let result = '';
  let i = 0;

  while (i < bytes.length) {
    const b0 = bytes[i];

    if (b0 <= 0x7f) {
      result += String.fromCharCode(b0);
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0) {
      if (!hasValidContinuations(bytes, i, 1)) return null;
      const codePoint = ((b0 & 0x1f) << 6) | (bytes[i + 1] & 0x3f);
      if (codePoint < 0x80) return null;
      result += String.fromCharCode(codePoint);
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0) {
      if (!hasValidContinuations(bytes, i, 2)) return null;
      const codePoint =
        ((b0 & 0x0f) << 12) |
        ((bytes[i + 1] & 0x3f) << 6) |
        (bytes[i + 2] & 0x3f);
      if (codePoint < 0x800 || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
        return null;
      }
      result += String.fromCharCode(codePoint);
      i += 3;
    } else if ((b0 & 0xf8) === 0xf0) {
      if (!hasValidContinuations(bytes, i, 3)) return null;
      const codePoint =
        ((b0 & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f);
      if (codePoint < 0x10000 || codePoint > 0x10ffff) return null;
      const adjusted = codePoint - 0x10000;
      result += String.fromCharCode(
        0xd800 + (adjusted >> 10),
        0xdc00 + (adjusted & 0x3ff),
      );
      i += 4;
    } else {
      return null;
    }
  }

  return result;
};

export const normalizeBase64Input = (input: string): string =>
  normalizeBase64Whitespace(input);

export const isValidBase64 = (input: string): boolean => {
  const cleaned = normalizeBase64Input(input);
  if (!cleaned || cleaned.length % 4 !== 0 || !BASE64_CLEAN_RE.test(cleaned)) {
    return false;
  }

  const firstPad = cleaned.indexOf('=');
  if (firstPad !== -1) {
    const padSlice = cleaned.slice(firstPad);
    if (!/^={1,2}$/.test(padSlice) || cleaned.length - firstPad > 2) {
      return false;
    }
  }

  return true;
};

export const encodeUtf8ToBase64 = (
  text: string,
  options: { wrapLines?: boolean; lineLength?: number } = {},
): string => encodeBytesToBase64(encodeUtf8Bytes(text), options);

export const decodeBase64ToUtf8 = (base64Input: string): Base64DecodeResult => {
  const cleaned = normalizeBase64Input(base64Input);
  if (!cleaned) {
    return { valid: false, error: 'Base64 input is empty.' };
  }

  if (!isValidBase64(cleaned)) {
    return {
      valid: false,
      error: 'Invalid Base64 characters, padding, or length.',
    };
  }

  const bytes = decodeBase64ToBytes(cleaned, { trimWhitespace: false });
  const decodedText = decodeUtf8Bytes(bytes);

  if (decodedText === null) {
    return {
      valid: false,
      error: 'Decoded bytes are not valid UTF-8 text.',
    };
  }

  return {
    valid: true,
    decodedText,
    byteLength: bytes.byteLength,
  };
};
