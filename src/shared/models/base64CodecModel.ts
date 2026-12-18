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

export interface Base64AssetSummary {
  fileName: string;
  cleanFileName: string;
  extension: string;
  mimeType: string;
  category: FileCategory;
  encodedLength: number;
}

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

export const encodeAssetTextToBase64 = (
  asset: Pick<FileAsset, 'name' | 'mimeType'>,
  text: string,
): { encoded: string; summary: Base64AssetSummary } => {
  const encoded = encodeUtf8ToBase64(text);
  const extension = getFileExtension(asset.name);
  const mimeType =
    asset.mimeType.trim() || inferMimeTypeFromFileName(asset.name);
  const category = detectFileCategory(asset.name, mimeType);

  return {
    encoded,
    summary: {
      fileName: asset.name,
      cleanFileName: buildCleanFileName(asset.name),
      extension,
      mimeType,
      category,
      encodedLength: encoded.length,
    },
  };
};

export const validateAndDecodeBase64 = (
  input: string,
): Base64DecodeResult & { normalized: string; isFormatValid: boolean } => {
  const normalized = normalizeBase64Input(input);
  const isFormatValid = isValidBase64(normalized);
  const decoded = decodeBase64ToUtf8(normalized);

  return {
    ...decoded,
    normalized,
    isFormatValid,
  };
};
