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

const buildMinimalJpegWithExif = (): Uint8Array =>
  new Uint8Array([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0xff, 0xd9,
  ]);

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
    // 0xff is never valid in UTF-8; "  " in Base64 decodes to 0xff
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
