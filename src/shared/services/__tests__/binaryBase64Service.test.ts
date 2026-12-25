import {
  decodeBase64ToBytes,
  encodeBytesPreviewToBase64,
  encodeBytesToBase64,
  wrapBase64Lines,
} from '../binaryBase64Service';

describe('binaryBase64Service', () => {
  it('round-trips empty and arbitrary binary payloads', () => {
    expect(encodeBytesToBase64(new Uint8Array())).toBe('');
    expect(Array.from(decodeBase64ToBytes(''))).toEqual([]);

    const sample = new Uint8Array([0x00, 0x01, 0x7f, 0x80, 0xff, 0x10]);
    const encoded = encodeBytesToBase64(sample);
    const decoded = decodeBase64ToBytes(encoded);

    expect(Array.from(decoded)).toEqual(Array.from(sample));
  });

  it('normalizes whitespace by default and respects trimWhitespace: false', () => {
    const payload = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const encoded = encodeBytesToBase64(payload);
    const wrapped = `${encoded.slice(0, 2)}\n  ${encoded.slice(2)}`;

    expect(Array.from(decodeBase64ToBytes(wrapped))).toEqual(
      Array.from(payload),
    );
    expect(() =>
      decodeBase64ToBytes(wrapped, { trimWhitespace: false }),
    ).toThrow();
  });

  it('rejects malformed length, padding, and characters', () => {
    expect(() => decodeBase64ToBytes('abc')).toThrow(/length/i);
    expect(() => decodeBase64ToBytes('====')).toThrow();
    expect(() => decodeBase64ToBytes('ab=c')).toThrow(/padding/i);
    expect(() => decodeBase64ToBytes('a=bc')).toThrow();
    expect(() => decodeBase64ToBytes('ab$d')).toThrow(/character/i);
  });

  it('generates bounded previews and wraps lines at 76 chars', () => {
    const sample = new Uint8Array(500).fill(65);
    const preview = encodeBytesPreviewToBase64(sample, 64);
    expect(preview.length).toBe(64);
    expect(encodeBytesPreviewToBase64(new Uint8Array(), 64)).toBe('');

    const wrapped = wrapBase64Lines('A'.repeat(160), 76);
    expect(wrapped.split('\n').map(line => line.length)).toEqual([76, 76, 8]);
  });
});
