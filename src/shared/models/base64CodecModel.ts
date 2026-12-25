import {
  buildCleanFileName,
  detectFileCategory,
  getFileExtension,
  type FileAsset,
  type FileCategory,
} from './fileAsset';
import {
  decodeBase64ToUtf8,
  encodeUtf8ToBase64,
  isValidBase64,
  normalizeBase64Input,
  type Base64DecodeResult,
} from '../services/base64Service';
import {
  decodeBase64ToBytes,
  encodeBytesToBase64,
} from '../services/binaryBase64Service';

export interface Base64AssetSummary {
  fileName: string;
  cleanFileName: string;
  extension: string;
  mimeType: string;
  category: FileCategory;
  encodedLength: number;
  scrubSupported: boolean;
}

export interface CodecEncodeOptions {
  wrapLines?: boolean;
  lineLength?: number;
  cleanSuffix?: string;
}

export interface CodecDecodeOptions {
  trimWhitespace?: boolean;
}

export type BinaryDecodeResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; error: string };

const EXTENSION_TO_MIME = new Map<string, string>([
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['heic', 'image/heic'],
  ['heif', 'image/heif'],
  ['gif', 'image/gif'],
  ['mp4', 'video/mp4'],
  ['mov', 'video/quicktime'],
  ['pdf', 'application/pdf'],
  ['txt', 'text/plain'],
  ['json', 'application/json'],
]);

export const inferMimeTypeFromFileName = (
  fileName: string,
  fallbackMimeType = 'application/octet-stream',
): string => {
  const ext = getFileExtension(fileName);
  if (!ext) {
    return fallbackMimeType;
  }
  return EXTENSION_TO_MIME.get(ext) ?? fallbackMimeType;
};

export const isMetadataScrubSupported = (
  mimeType: string,
  extension: string,
): boolean => {
  const normalizedMime = mimeType.trim().toLowerCase();
  const normalizedExt = extension.trim().toLowerCase();
  return (
    normalizedMime === 'image/jpeg' ||
    normalizedMime === 'image/jpg' ||
    normalizedMime === 'image/png' ||
    normalizedExt === 'jpg' ||
    normalizedExt === 'jpeg' ||
    normalizedExt === 'png'
  );
};

const buildAssetSummary = (
  asset: Pick<FileAsset, 'name' | 'mimeType'>,
  encodedLength: number,
  cleanSuffix?: string,
): Base64AssetSummary => {
  const extension = getFileExtension(asset.name);
  const mimeType =
    asset.mimeType.trim() || inferMimeTypeFromFileName(asset.name);
  const category = detectFileCategory(asset.name, mimeType);

  return {
    fileName: asset.name,
    cleanFileName: buildCleanFileName(asset.name, cleanSuffix),
    extension,
    mimeType,
    category,
    encodedLength,
    scrubSupported: isMetadataScrubSupported(mimeType, extension),
  };
};

export const encodeAssetTextToBase64 = (
  asset: Pick<FileAsset, 'name' | 'mimeType'>,
  text: string,
  options: CodecEncodeOptions = {},
): { encoded: string; summary: Base64AssetSummary } => {
  const encoded = encodeUtf8ToBase64(text, {
    wrapLines: options.wrapLines,
    lineLength: options.lineLength,
  });
  return {
    encoded,
    summary: buildAssetSummary(asset, encoded.length, options.cleanSuffix),
  };
};

export const encodeAssetBytesToBase64 = (
  asset: Pick<FileAsset, 'name' | 'mimeType'>,
  bytes: Uint8Array,
  options: CodecEncodeOptions = {},
): { encoded: string; summary: Base64AssetSummary } => {
  const encoded = encodeBytesToBase64(bytes, {
    wrapLines: options.wrapLines,
    lineLength: options.lineLength,
  });
  return {
    encoded,
    summary: buildAssetSummary(asset, encoded.length, options.cleanSuffix),
  };
};

export const validateAndDecodeBase64 = (
  input: string,
  options: CodecDecodeOptions = {},
): Base64DecodeResult & { normalized: string; isFormatValid: boolean } => {
  const trimWhitespace = options.trimWhitespace !== false;
  const normalized = trimWhitespace ? normalizeBase64Input(input) : input;
  const hasWhitespace = /\s/.test(normalized);
  const isFormatValid =
    (trimWhitespace || !hasWhitespace) && isValidBase64(normalized);

  if (!trimWhitespace && hasWhitespace) {
    return {
      valid: false,
      decodedText: '',
      error: 'Base64 input contains whitespace while trimming is disabled.',
      normalized,
      isFormatValid: false,
    };
  }

  const decoded = decodeBase64ToUtf8(normalized);

  return {
    ...decoded,
    normalized,
    isFormatValid,
  };
};

export const decodeBase64ToAssetBytes = (
  input: string,
  options: CodecDecodeOptions = {},
): BinaryDecodeResult => {
  try {
    return {
      ok: true,
      bytes: decodeBase64ToBytes(input, options),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to decode Base64 payload.',
    };
  }
};
