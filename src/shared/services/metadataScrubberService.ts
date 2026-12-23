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
  originalSizeBytes: number;
  cleanedSizeBytes: number;
  bytesSaved: number;
  cleanedBytes: Uint8Array;
  checklist: MetadataChecklistState;
}

export interface JpegStripOptions {
  /** Strip APP1 (EXIF / GPS / XMP). Defaults to true. */
  stripApp1?: boolean;
  /** Strip APP13 (IPTC). Defaults to true. */
  stripApp13?: boolean;
  /** Strip vendor/other APP segments (APP2–APP12, APP14–APP15). Defaults to false. */
  stripVendorAppSegments?: boolean;
}

const isJpegBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8;

const isStandaloneJpegMarker = (marker: number): boolean =>
  marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7);

export const stripJpegMetadataSegments = (
  bytes: Uint8Array,
  options: JpegStripOptions = {},
): Uint8Array => {
  if (!isJpegBytes(bytes)) {
    return new Uint8Array(bytes);
  }

  const stripApp1 = options.stripApp1 ?? true;
  const stripApp13 = options.stripApp13 ?? true;
  const stripVendorAppSegments = options.stripVendorAppSegments ?? false;

  const chunks: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  let strippedAny = false;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const marker = bytes[offset + 1];

    // Start of Scan (SOS): preserve remaining compressed image bitstream as-is
    if (marker === 0xda) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    if (isStandaloneJpegMarker(marker)) {
      chunks.push(bytes.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }

    if (offset + 3 >= bytes.length) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const segmentLength = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) {
      chunks.push(bytes.subarray(offset));
      break;
    }

    const totalSegmentEnd = offset + 2 + segmentLength;
    const isAppSegment = marker >= 0xe1 && marker <= 0xef;

    let shouldStrip = false;
    if (isAppSegment) {
      if (marker === 0xe1) {
        shouldStrip = stripApp1;
      } else if (marker === 0xed) {
        shouldStrip = stripApp13;
      } else {
        shouldStrip = stripVendorAppSegments;
      }
    }

    if (shouldStrip) {
      strippedAny = true;
    } else {
      chunks.push(bytes.subarray(offset, totalSegmentEnd));
    }

    offset = totalSegmentEnd;
  }

  if (!strippedAny) {
    return new Uint8Array(bytes);
  }

  const totalLength = chunks.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(totalLength);
  let writeOffset = 0;

  for (const part of chunks) {
    merged.set(part, writeOffset);
    writeOffset += part.byteLength;
  }

  return merged;
};

export const scrubAssetMetadata = (
  asset: Pick<FileAsset, 'name' | 'category' | 'sizeBytes'>,
  rawBytes: Uint8Array,
  stripOptions?: JpegStripOptions,
): ScrubbedFileResult => {
  const cleanedBytes =
    asset.category === 'photo' && isJpegBytes(rawBytes)
      ? stripJpegMetadataSegments(rawBytes, stripOptions)
      : new Uint8Array(rawBytes);

  const originalSizeBytes = Math.max(asset.sizeBytes, rawBytes.byteLength);
  const cleanedSizeBytes = cleanedBytes.byteLength;
  const bytesSaved = Math.max(0, originalSizeBytes - cleanedSizeBytes);

  return {
    fileName: buildCleanFileName(asset.name),
    category: asset.category,
    originalSizeBytes,
    cleanedSizeBytes,
    bytesSaved,
    cleanedBytes,
    checklist: completeMetadataChecklist(asset.category),
  };
};
