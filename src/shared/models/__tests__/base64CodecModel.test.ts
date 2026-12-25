import {
  decodeBase64ToAssetBytes,
  encodeAssetBytesToBase64,
  encodeAssetTextToBase64,
  inferMimeTypeFromFileName,
  isMetadataScrubSupported,
  validateAndDecodeBase64,
} from '../base64CodecModel';

describe('base64CodecModel', () => {
  it('infers MIME types from file extensions with fallback', () => {
    expect(inferMimeTypeFromFileName('photo.JPG')).toBe('image/jpeg');
    expect(inferMimeTypeFromFileName('report.pdf')).toBe('application/pdf');
    expect(inferMimeTypeFromFileName('archive.custom')).toBe(
      'application/octet-stream',
    );
  });

  it('reports metadata scrub support for JPEG files only', () => {
    expect(isMetadataScrubSupported('image/jpeg', 'jpg')).toBe(true);
    expect(isMetadataScrubSupported('', 'jpeg')).toBe(true);
    expect(isMetadataScrubSupported('application/pdf', 'pdf')).toBe(false);
    expect(isMetadataScrubSupported('application/json', 'json')).toBe(false);
  });

  it('encodes asset text with metadata summary and decodes cleanly', () => {
    const { encoded, summary } = encodeAssetTextToBase64(
      { name: 'notes.txt', mimeType: '' },
      'Local-first FOSS notes',
    );

    expect(summary.cleanFileName).toBe('notes_clean.txt');
    expect(summary.category).toBe('document');
    expect(summary.mimeType).toBe('text/plain');
    expect(summary.encodedLength).toBe(encoded.length);
    expect(summary.scrubSupported).toBe(false);

    const decoded = validateAndDecodeBase64(encoded);
    expect(decoded.isFormatValid).toBe(true);
    expect(decoded.valid).toBe(true);
    expect(decoded.decodedText).toBe('Local-first FOSS notes');
  });

  it('respects trimWhitespace option when decoding', () => {
    const { encoded } = encodeAssetTextToBase64(
      { name: 'notes.txt', mimeType: '' },
      'Local-first FOSS notes',
    );
    const wrapped = `${encoded.slice(0, 12)}\n  ${encoded.slice(12)}`;

    const trimmed = validateAndDecodeBase64(wrapped, { trimWhitespace: true });
    expect(trimmed.valid).toBe(true);
    expect(trimmed.decodedText).toBe('Local-first FOSS notes');

    const strict = validateAndDecodeBase64(wrapped, { trimWhitespace: false });
    expect(strict.isFormatValid).toBe(false);
    expect(strict.valid).toBe(false);
  });

  it('encodes and decodes binary asset bytes cleanly', () => {
    const bytes = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
    ]);
    const { encoded, summary } = encodeAssetBytesToBase64(
      { name: 'camera_shot.jpg', mimeType: '' },
      bytes,
    );

    expect(summary.cleanFileName).toBe('camera_shot_clean.jpg');
    expect(summary.category).toBe('photo');
    expect(summary.mimeType).toBe('image/jpeg');
    expect(summary.encodedLength).toBe(encoded.length);
    expect(summary.scrubSupported).toBe(true);

    const decoded = decodeBase64ToAssetBytes(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(Array.from(decoded.bytes)).toEqual(Array.from(bytes));
    }
  });

  it('returns an error result for invalid binary Base64 payloads', () => {
    const decoded = decodeBase64ToAssetBytes('not valid base64!!');
    expect(decoded.ok).toBe(false);
    if (!decoded.ok) {
      expect(decoded.error.length).toBeGreaterThan(0);
    }
  });

  it('flags invalid Base64 payloads cleanly', () => {
    const decoded = validateAndDecodeBase64('not valid base64!!');
    expect(decoded.isFormatValid).toBe(false);
    expect(decoded.valid).toBe(false);
  });
});
