import {
  encodeAssetTextToBase64,
  inferMimeTypeFromFileName,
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

  it('encodes asset text with metadata summary and decodes cleanly', () => {
    const { encoded, summary } = encodeAssetTextToBase64(
      { name: 'notes.txt', mimeType: '' },
      'Local-first FOSS notes',
    );

    expect(summary.cleanFileName).toBe('notes_clean.txt');
    expect(summary.category).toBe('document');
    expect(summary.mimeType).toBe('text/plain');
    expect(summary.encodedLength).toBe(encoded.length);

    const decoded = validateAndDecodeBase64(encoded);
    expect(decoded.isFormatValid).toBe(true);
    expect(decoded.valid).toBe(true);
    expect(decoded.decodedText).toBe('Local-first FOSS notes');
  });

  it('flags invalid Base64 payloads cleanly', () => {
    const decoded = validateAndDecodeBase64('not valid base64!!');
    expect(decoded.isFormatValid).toBe(false);
    expect(decoded.valid).toBe(false);
  });
});
