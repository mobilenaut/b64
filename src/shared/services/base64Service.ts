export interface Base64DecodeResult {
  valid: boolean;
  decodedText?: string;
  byteLength?: number;
  error?: string;
}

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_CHAR_TO_VAL = new Map<string, number>(
  Array.from(BASE64_ALPHABET, (char, index) => [char, index]),
);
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
      if (codePoint < 0x800 || (codePoint >= 0xd800 && codePoint <= 0xdfff))
        return null;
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

const encodeBytesToBase64 = (bytes: Uint8Array): string => {
  let output = '';

  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    output += BASE64_ALPHABET[(triple >>> 18) & 0x3f];
    output += BASE64_ALPHABET[(triple >>> 12) & 0x3f];
    output += hasB1 ? BASE64_ALPHABET[(triple >>> 6) & 0x3f] : '=';
    output += hasB2 ? BASE64_ALPHABET[triple & 0x3f] : '=';
  }

  return output;
};

const decodeBase64ToBytes = (normalizedBase64: string): Uint8Array => {
  const padCount = normalizedBase64.endsWith('==')
    ? 2
    : normalizedBase64.endsWith('=')
    ? 1
    : 0;
  const outputLength = (normalizedBase64.length / 4) * 3 - padCount;
  const bytes = new Uint8Array(Math.max(0, outputLength));

  let byteIndex = 0;
  for (let i = 0; i < normalizedBase64.length; i += 4) {
    const c0 = BASE64_CHAR_TO_VAL.get(normalizedBase64[i]) ?? 0;
    const c1 = BASE64_CHAR_TO_VAL.get(normalizedBase64[i + 1]) ?? 0;
    const isPad2 = normalizedBase64[i + 2] === '=';
    const isPad3 = normalizedBase64[i + 3] === '=';
    const c2 = isPad2
      ? 0
      : BASE64_CHAR_TO_VAL.get(normalizedBase64[i + 2]) ?? 0;
    const c3 = isPad3
      ? 0
      : BASE64_CHAR_TO_VAL.get(normalizedBase64[i + 3]) ?? 0;

    const sextet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;

    if (byteIndex < bytes.length) {
      bytes[byteIndex] = (sextet >>> 16) & 0xff;
      byteIndex += 1;
    }
    if (!isPad2 && byteIndex < bytes.length) {
      bytes[byteIndex] = (sextet >>> 8) & 0xff;
      byteIndex += 1;
    }
    if (!isPad3 && byteIndex < bytes.length) {
      bytes[byteIndex] = sextet & 0xff;
      byteIndex += 1;
    }
  }

  return bytes;
};

export const normalizeBase64Input = (input: string): string =>
  input.replace(/\s+/g, '');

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

export const encodeUtf8ToBase64 = (text: string): string =>
  encodeBytesToBase64(encodeUtf8Bytes(text));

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

  const bytes = decodeBase64ToBytes(cleaned);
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
