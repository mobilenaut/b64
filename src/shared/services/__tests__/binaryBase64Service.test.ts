import {
  decodeBase64ToBytes,
  encodeBytesToBase64,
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
    expect(() => decodeBase64ToBytes('abc')).toThrow();
    expect(() => decodeBase64ToBytes('===')).toThrow();
    expect(() => decodeBase64ToBytes('ab$d')).toThrow();
  });
});
