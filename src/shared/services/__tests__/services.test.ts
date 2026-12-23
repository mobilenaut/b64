import {
  decodeBase64ToUtf8,
  encodeUtf8ToBase64,
  isValidBase64,
  normalizeBase64Input,
} from '../base64Service';
import {
  scrubAssetMetadata,
  stripJpegMetadataSegments,
} from '../metadataScrubberService';

const asciiBytes = (value: string): number[] =>
  Array.from(value).map(ch => ch.charCodeAt(0));

const buildSegment = (markerLowByte: number, payload: number[]): number[] => {
  const length = payload.length + 2;
  return [0xff, markerLowByte, (length >> 8) & 0xff, length & 0xff, ...payload];
};

const buildMinimalJpegWithExif = (): Uint8Array =>
  new Uint8Array([
    0xff,
    0xd8,
    ...buildSegment(0xe1, [...asciiBytes('Exif'), 0x00, 0x00]),
    0xff,
    0xd9,
  ]);

const buildSyntheticJpegWithMakerNoteGpsLeak = (): Uint8Array => {
  const exifPayload = [...asciiBytes('Exif'), 0x00, 0x00];
  const makerNoteGpsPayload = [
    ...asciiBytes('MakerNote\0GPS:37.7749,-122.4194'),
  ];
  const iptcPayload = [...asciiBytes('IPTC 37.7749,-122.4194')];
  const compressedScan = [0xff, 0xda, 0x00, 0x03, 0x00, 0x11, 0x22, 0xff, 0xd9];

  return new Uint8Array([
    0xff,
    0xd8,
    ...buildSegment(0xe1, exifPayload),
    ...buildSegment(0xe2, makerNoteGpsPayload), // APP2 vendor/MakerNote-style segment
    ...buildSegment(0xed, iptcPayload), // APP13 IPTC segment
    ...compressedScan,
  ]);
};

const containsAscii = (bytes: Uint8Array, needle: string): boolean => {
  const target = asciiBytes(needle);
  for (let i = 0; i <= bytes.length - target.length; i += 1) {
    let matched = true;
    for (let j = 0; j < target.length; j += 1) {
      if (bytes[i + j] !== target[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return true;
    }
  }
  return false;
};

describe('base64Service', () => {
  it('encodes and decodes ASCII and UTF-8 strings losslessly', () => {
    const sample = 'Hello b64! Privacy & FOSS — ☕🚀';
    const encoded = encodeUtf8ToBase64(sample);
    expect(isValidBase64(encoded)).toBe(true);

    const result = decodeBase64ToUtf8(encoded);
    expect(result.valid).toBe(true);
    expect(result.decodedText).toBe(sample);
  });

  it('normalizes whitespace and rejects malformed Base64', () => {
    const encoded = encodeUtf8ToBase64('mobilenaut');
    const wrapped = `${encoded.slice(0, 6)}\n  ${encoded.slice(6)}`;
    expect(normalizeBase64Input(wrapped)).toBe(encoded);
    expect(decodeBase64ToUtf8(wrapped).decodedText).toBe('mobilenaut');

    expect(isValidBase64('not-valid-base64!!!')).toBe(false);
    expect(decodeBase64ToUtf8('abc').valid).toBe(false);
    expect(decodeBase64ToUtf8('').valid).toBe(false);
  });

  it('rejects decoded bytes that are invalid UTF-8 sequences', () => {
    // 0xff is never valid in UTF-8; "//8=" in Base64 decodes to 0xff
    const invalidUtf8Base64 = encodeUtf8ToBase64('test').slice(0, 0) || '//8=';
    const result = decodeBase64ToUtf8(invalidUtf8Base64);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('UTF-8');
  });
});

describe('metadataScrubberService', () => {
  it('strips APP1 EXIF segments from JPEG bytes while keeping SOI and EOI', () => {
    const jpegWithExif = buildMinimalJpegWithExif();
    const stripped = stripJpegMetadataSegments(jpegWithExif);

    expect(stripped.byteLength).toBe(4);
    expect(Array.from(stripped)).toEqual([0xff, 0xd8, 0xff, 0xd9]);
  });

  it('preserves non-APP JPEG markers and returns a copy when no metadata is present', () => {
    const cleanJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const result = stripJpegMetadataSegments(cleanJpeg);

    expect(result).not.toBe(cleanJpeg);
    expect(Array.from(result)).toEqual([0xff, 0xd8, 0xff, 0xd9]);
  });

  it('leaks MakerNote/APP2 GPS when vendor APP stripping is off, and strips it when enabled', () => {
    const leakyJpeg = buildSyntheticJpegWithMakerNoteGpsLeak();

    const defaultStripped = stripJpegMetadataSegments(leakyJpeg, {
      stripApp1: true,
      stripApp13: true,
      stripVendorAppSegments: false,
    });
    expect(containsAscii(defaultStripped, '37.7749,-122.4194')).toBe(true);

    const fullyStripped = stripJpegMetadataSegments(leakyJpeg, {
      stripApp1: true,
      stripApp13: true,
      stripVendorAppSegments: true,
    });
    expect(containsAscii(fullyStripped, 'MakerNote')).toBe(false);
    expect(containsAscii(fullyStripped, '37.7749,-122.4194')).toBe(false);
    expect(containsAscii(fullyStripped, 'IPTC')).toBe(false);
    expect(Array.from(fullyStripped.slice(-4))).toEqual([
      0x11, 0x22, 0xff, 0xd9,
    ]);
  });

  it('returns a completed checklist and clean filename when scrubbing an asset', () => {
    const jpegWithExif = buildMinimalJpegWithExif();
    const result = scrubAssetMetadata(
      {
        name: 'camera_shot.jpg',
        category: 'photo',
        sizeBytes: jpegWithExif.byteLength,
      },
      jpegWithExif,
    );

    expect(result.fileName).toBe('camera_shot_clean.jpg');
    expect(result.bytesSaved).toBe(10);
    expect(result.checklist.isComplete).toBe(true);
    expect(
      result.checklist.steps.every(step => step.status === 'completed'),
    ).toBe(true);
  });
});
