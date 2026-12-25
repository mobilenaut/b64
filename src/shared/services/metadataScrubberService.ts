import {
  buildCleanFileName,
  type FileAsset,
  type FileCategory,
} from '../models/fileAsset';
import {
  completeMetadataChecklist,
  type MetadataChecklistState,
} from '../models/metadataChecklistModel';

export interface ScrubbedFileResult {
  fileName: string;
  category: FileCategory;
  formatId: string;
  scrubbed: boolean;
  originalSizeBytes: number;
  cleanedSizeBytes: number;
  bytesSaved: number;
  cleanedBytes: Uint8Array;
  checklist: MetadataChecklistState;
}

export interface JpegStripOptions {
  /** Legacy/master toggle for APP1 (EXIF + XMP). Defaults to true. */
  stripApp1?: boolean;
  /** Strip EXIF/GPS metadata (JPEG APP1 Exif, PNG eXIf). Defaults to stripApp1 ?? true. */
  stripExif?: boolean;
  /** Strip XMP metadata (JPEG APP1 XMP, PNG iTXt XMP). Defaults to stripApp1 ?? true. */
  stripXmp?: boolean;
  /** Strip IPTC & text metadata (JPEG APP13, PNG tEXt/zTXt/iTXt/tIME). Defaults to true. */
  stripApp13?: boolean;
  /** Strip comments (JPEG COM 0xFE). Defaults to true. */
  stripComments?: boolean;
  /** Strip vendor/other segments (JPEG APP2–12/14–15, PNG iCCP/pHYs). Defaults to false. */
  stripVendorAppSegments?: boolean;
  /** Optional custom filename suffix (e.g., "_clean" or "clean"). */
  cleanSuffix?: string;
}

export interface MetadataScrubHandler {
  id: string;
  label: string;
  matchesBytes: (bytes: Uint8Array) => boolean;
  scrub: (bytes: Uint8Array, options: JpegStripOptions) => Uint8Array;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00] as const; // "Exif\0\0"
const XMP_STD_PREFIX = 'http://ns.adobe.com/xap/1.0/\0';
const XMP_EXT_PREFIX = 'http://ns.adobe.com/xmp/extension/\0';
const PNG_XMP_KEYWORD = 'XML:com.adobe.xmp\0';

const startsWithAscii = (
  bytes: Uint8Array,
  offset: number,
  ascii: string,
): boolean => {
  if (offset + ascii.length > bytes.length) {
    return false;
  }
  for (let i = 0; i < ascii.length; i += 1) {
    if (bytes[offset + i] !== ascii.charCodeAt(i)) {
      return false;
    }
  }
  return true;
};

const startsWithBytes = (
  bytes: Uint8Array,
  offset: number,
  pattern: readonly number[],
): boolean => {
  if (offset + pattern.length > bytes.length) {
    return false;
  }
  for (let i = 0; i < pattern.length; i += 1) {
    if (bytes[offset + i] !== pattern[i]) {
      return false;
    }
  }
  return true;
};

const mergeChunks = (chunks: Uint8Array[]): Uint8Array => {
  const totalLength = chunks.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(totalLength);
  let writeOffset = 0;
  for (const part of chunks) {
    merged.set(part, writeOffset);
    writeOffset += part.byteLength;
  }
  return merged;
};

export const isJpegBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8;

export const isPngBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 24 && startsWithBytes(bytes, 0, PNG_SIGNATURE);

const isStandaloneJpegMarker = (marker: number): boolean =>
  marker === 0x01 ||
  marker === 0xd8 ||
  marker === 0xd9 ||
  (marker >= 0xd0 && marker <= 0xd7);

export const stripJpegMetadataSegments = (
  bytes: Uint8Array,
  options: JpegStripOptions = {},
): Uint8Array => {
  if (!isJpegBytes(bytes)) {
    return new Uint8Array(bytes);
  }

  const defaultApp1 = options.stripApp1 ?? true;
  const stripExif = options.stripExif ?? defaultApp1;
  const stripXmp = options.stripXmp ?? defaultApp1;
  const stripApp13 = options.stripApp13 ?? true;
  const stripComments = options.stripComments ?? true;
  const stripVendorAppSegments = options.stripVendorAppSegments ?? false;

  const chunks: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  let strippedAny = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const markerStart = offset;
    // Per JPEG spec, any number of 0xFF fill bytes may precede a marker
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }

    if (offset >= bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    const marker = bytes[offset];
    offset += 1;

    // Stuffed 0xFF00 byte outside scan should be preserved verbatim
    if (marker === 0x00) {
      chunks.push(bytes.subarray(markerStart, offset));
      continue;
    }

    // Start of Scan (SOS): preserve remaining compressed bitstream as-is
    if (marker === 0xda) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    if (isStandaloneJpegMarker(marker)) {
      chunks.push(bytes.subarray(markerStart, offset));
      continue;
    }

    if (offset + 2 > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    const payloadStart = offset + 2;
    const totalSegmentEnd = offset + segmentLength;

    let shouldStrip = false;
    if (marker === 0xe1) {
      if (startsWithBytes(bytes, payloadStart, EXIF_HEADER)) {
        shouldStrip = stripExif;
      } else if (
        startsWithAscii(bytes, payloadStart, XMP_STD_PREFIX) ||
        startsWithAscii(bytes, payloadStart, XMP_EXT_PREFIX)
      ) {
        shouldStrip = stripXmp;
      } else {
        // Unknown/custom APP1 payload: follow master APP1 or vendor flag
        shouldStrip =
          options.stripApp1 !== undefined
            ? options.stripApp1
            : stripExif || stripXmp || stripVendorAppSegments;
      }
    } else if (marker === 0xed) {
      shouldStrip = stripApp13;
    } else if (marker === 0xfe) {
      shouldStrip = stripComments;
    } else if (marker >= 0xe2 && marker <= 0xef) {
      shouldStrip = stripVendorAppSegments;
    }

    if (shouldStrip) {
      strippedAny = true;
    } else {
      chunks.push(bytes.subarray(markerStart, totalSegmentEnd));
    }

    offset = totalSegmentEnd;
  }

  return strippedAny ? mergeChunks(chunks) : new Uint8Array(bytes);
};

export const stripPngMetadataChunks = (
  bytes: Uint8Array,
  options: JpegStripOptions = {},
): Uint8Array => {
  if (!isPngBytes(bytes)) {
    return new Uint8Array(bytes);
  }

  const defaultApp1 = options.stripApp1 ?? true;
  const stripExif = options.stripExif ?? defaultApp1;
  const stripXmp = options.stripXmp ?? defaultApp1;
  const stripTextAndTime =
    (options.stripApp13 ?? true) || (options.stripComments ?? true);
  const stripVendor = options.stripVendorAppSegments ?? false;

  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  let strippedAny = false;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const dataLength =
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0;

    const totalChunkSize = 12 + dataLength;
    if (offset + totalChunkSize > bytes.length) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const chunkType = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );
    const dataStart = offset + 8;

    let shouldStrip = false;
    if (chunkType === 'eXIf') {
      shouldStrip = stripExif;
    } else if (chunkType === 'iTXt') {
      if (startsWithAscii(bytes, dataStart, PNG_XMP_KEYWORD)) {
        shouldStrip = stripXmp;
      } else {
        shouldStrip = stripTextAndTime;
      }
    } else if (
      chunkType === 'tEXt' ||
      chunkType === 'zTXt' ||
      chunkType === 'tIME'
    ) {
      shouldStrip = stripTextAndTime;
    } else if (chunkType === 'iCCP' || chunkType === 'pHYs') {
      shouldStrip = stripVendor;
    }

    if (shouldStrip) {
      strippedAny = true;
    } else {
      chunks.push(bytes.subarray(offset, offset + totalChunkSize));
    }

    offset += totalChunkSize;
    if (chunkType === 'IEND') {
      if (offset < bytes.length) {
        chunks.push(bytes.subarray(offset));
      }
      break;
    }
  }

  return strippedAny ? mergeChunks(chunks) : new Uint8Array(bytes);
};

// --- Pluggable Scrubber Registry (Core ships JPEG + PNG; Pro registers HEIC/WebP/PDF/MP4) ---

const scrubberRegistry: MetadataScrubHandler[] = [
  {
    id: 'jpeg',
    label: 'JPEG',
    matchesBytes: isJpegBytes,
    scrub: stripJpegMetadataSegments,
  },
  {
    id: 'png',
    label: 'PNG',
    matchesBytes: isPngBytes,
    scrub: stripPngMetadataChunks,
  },
];

export function registerMetadataScrubber(handler: MetadataScrubHandler): void {
  const existingIndex = scrubberRegistry.findIndex(h => h.id === handler.id);
  if (existingIndex >= 0) {
    scrubberRegistry[existingIndex] = handler;
  } else {
    scrubberRegistry.push(handler);
  }
}

export function unregisterMetadataScrubber(id: string): void {
  const idx = scrubberRegistry.findIndex(h => h.id === id);
  if (idx >= 0) {
    scrubberRegistry.splice(idx, 1);
  }
}

export function detectScrubHandler(
  bytes: Uint8Array,
): MetadataScrubHandler | null {
  for (const handler of scrubberRegistry) {
    if (handler.matchesBytes(bytes)) {
      return handler;
    }
  }
  return null;
}

function normalizeSuffix(rawSuffix?: string): string {
  const cleaned = (rawSuffix ?? 'clean').trim().replace(/^_+/, '');
  return cleaned || 'clean';
}

export const scrubAssetMetadata = (
  asset: Pick<FileAsset, 'name' | 'category' | 'sizeBytes'>,
  rawBytes: Uint8Array,
  stripOptions: JpegStripOptions = {},
): ScrubbedFileResult => {
  const handler = detectScrubHandler(rawBytes);
  const cleanedBytes = handler
    ? handler.scrub(rawBytes, stripOptions)
    : new Uint8Array(rawBytes);

  const originalSizeBytes = Math.max(asset.sizeBytes, rawBytes.byteLength);
  const cleanedSizeBytes = cleanedBytes.byteLength;
  const bytesSaved = Math.max(0, originalSizeBytes - cleanedSizeBytes);

  return {
    fileName: buildCleanFileName(
      asset.name,
      normalizeSuffix(stripOptions.cleanSuffix),
    ),
    category: asset.category,
    formatId: handler ? handler.id : 'passthrough',
    scrubbed: handler !== null,
    originalSizeBytes,
    cleanedSizeBytes,
    bytesSaved,
    cleanedBytes,
    checklist: completeMetadataChecklist(asset.category),
  };
};
