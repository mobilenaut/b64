export type FileCategory = 'photo' | 'video' | 'document';

export interface FileAsset {
  name: string;
  uri: string;
  mimeType: string;
  sizeBytes: number;
  category: FileCategory;
  base64Data?: string;
}

const PHOTO_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'heic',
  'heif',
  'gif',
  'avif',
  'bmp',
  'tiff',
]);

const VIDEO_EXTENSIONS = new Set([
  'mp4',
  'mov',
  'm4v',
  'webm',
  'avi',
  'mkv',
  '3gp',
]);
const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

export const getFileExtension = (fileName: string): string => {
  const trimmed = fileName.trim();
  const lastDotIndex = trimmed.lastIndexOf('.');
  if (lastDotIndex <= 0 || lastDotIndex === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(lastDotIndex + 1).toLowerCase();
};

export const detectFileCategory = (
  fileName: string,
  mimeType = '',
): FileCategory => {
  const normalizedMime = mimeType.trim().toLowerCase();
  if (normalizedMime.startsWith('image/')) {
    return 'photo';
  }
  if (normalizedMime.startsWith('video/')) {
    return 'video';
  }

  const ext = getFileExtension(fileName);
  if (PHOTO_EXTENSIONS.has(ext)) {
    return 'photo';
  }
  if (VIDEO_EXTENSIONS.has(ext)) {
    return 'video';
  }

  return 'document';
};

export const buildCleanFileName = (
  fileName: string,
  suffix = 'clean',
): string => {
  const trimmed = fileName.trim() || 'file';
  const normalizedSuffix = suffix.trim().replace(/^_+/, '') || 'clean';
  const ext = getFileExtension(trimmed);
  if (!ext) {
    return `${trimmed}_${normalizedSuffix}`;
  }
  const stem = trimmed.slice(0, trimmed.length - ext.length - 1) || 'file';
  return `${stem}_${normalizedSuffix}.${ext}`;
};

export const formatFileSize = (sizeBytes: number): string => {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return '0 B';
  }
  const exponent = Math.min(
    Math.floor(Math.log(sizeBytes) / Math.log(1024)),
    SIZE_UNITS.length - 1,
  );
  const value = sizeBytes / 1024 ** exponent;
  const formatted = exponent === 0 ? `${Math.round(value)}` : value.toFixed(1);
  return `${formatted} ${SIZE_UNITS[exponent]}`;
};
