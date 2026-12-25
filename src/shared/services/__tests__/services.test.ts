import {
  decodeBase64ToUtf8,
  encodeUtf8ToBase64,
  isValidBase64,
  normalizeBase64Input,
} from '../base64Service';
import {
  encodeBytesPreviewToBase64,
  wrapBase64Lines,
} from '../binaryBase64Service';
import {
  registerMetadataScrubber,
  scrubAssetMetadata,
  stripJpegMetadataSegments,
  stripPngMetadataChunks,
  unregisterMetadataScrubber,
} from '../metadataScrubberService';

const asciiBytes = (str: string): number[] =>
  Array.from(str, ch => ch.charCodeAt(0));

const bytesToLatin1 = (bytes: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
};

const buildJpegSegment = (marker: number, payload: number[]): number[] => {
  const length = payload.length + 2;
  return [0xff, marker, (length >> 8) & 0xff, length & 0xff, ...payload];
};

const buildPngChunk = (type: string, data: number[]): number[] => {
  const len = data.length;
  return [
    (len >>> 24) & 0xff,
    (len >>> 16) & 0xff,
    (len >>> 8) & 0xff,
    len & 0xff,
    ...asciiBytes(type),
    ...data,
    0x00,
    0x00,
    0x00,
    0x00, // placeholder CRC for structural chunk test
  ];
};

describe('base64Service (UTF-8 text codec)', () => {
  it('round-trips ASCII, multi-byte UTF-8, and emoji', () => {
    const text = 'b64 privacy 🔒 — தமிழ் & 日本語';
    const encoded = encodeUtf8ToBase64(text);
    expect(isValidBase64(encoded)).toBe(true);

    const decoded = decodeBase64ToUtf8(encoded);
    expect(decoded.valid).toBe(true);
    expect(decoded.decodedText).toBe(text);
  });

  it('normalizes whitespace and rejects invalid UTF-8 binary payloads', () => {
    expect(normalizeBase64Input('SGVs\n bG8=')).toBe('SGVsbG8=');
    // 0xFF 0xFE 0xFD is not valid UTF-8
    const invalidUtf8 = decodeBase64ToUtf8('//79');
    expect(invalidUtf8.valid).toBe(false);
    expect(invalidUtf8.error).toContain('UTF-8');
  });

  it('rejects empty or malformed Base64 inputs', () => {
    expect(isValidBase64('')).toBe(false);
    expect(isValidBase64('abc')).toBe(false);
    expect(decodeBase64ToUtf8('   ').valid).toBe(false);
  });
});

describe('metadataScrubberService (JPEG, PNG & pluggable registry)', () => {
  it('strips APP1 EXIF independently from APP1 XMP and handles 0xFF fill padding', () => {
    const exifPayload = [...asciiBytes('Exif\0\0'), ...asciiBytes('GPS_DATA')];
    const xmpPayload = [
      ...asciiBytes('http://ns.adobe.com/xap/1.0/\0'),
      ...asciiBytes('<x:xmpmeta/>'),
    ];
    const iptcPayload = asciiBytes('IPTC_AUTHOR');
    const comPayload = asciiBytes('Created by SecretTool');
    const app2Payload = asciiBytes('ICC_PROFILE_DATA');

    const jpeg = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xff, // repeated 0xFF fill bytes before EXIF APP1
      ...buildJpegSegment(0xe1, exifPayload),
      ...buildJpegSegment(0xe1, xmpPayload),
      ...buildJpegSegment(0xed, iptcPayload),
      ...buildJpegSegment(0xfe, comPayload),
      ...buildJpegSegment(0xe2, app2Payload),
      0xff,
      0xda,
      0x00,
      0x04,
      0x11,
      0x22,
      0xff,
      0xd9, // SOS + EOI
    ]);

    const exifOnly = bytesToLatin1(
      stripJpegMetadataSegments(jpeg, {
        stripExif: true,
        stripXmp: false,
        stripApp13: false,
        stripComments: true,
        stripVendorAppSegments: false,
      }),
    );
    expect(exifOnly).not.toContain('GPS_DATA');
    expect(exifOnly).not.toContain('SecretTool');
    expect(exifOnly).toContain('<x:xmpmeta/>');
    expect(exifOnly).toContain('IPTC_AUTHOR');
    expect(exifOnly).toContain('ICC_PROFILE_DATA');

    const xmpAndVendor = bytesToLatin1(
      stripJpegMetadataSegments(jpeg, {
        stripExif: false,
        stripXmp: true,
        stripApp13: true,
        stripComments: false,
        stripVendorAppSegments: true,
      }),
    );
    expect(xmpAndVendor).toContain('GPS_DATA');
    expect(xmpAndVendor).not.toContain('<x:xmpmeta/>');
    expect(xmpAndVendor).not.toContain('IPTC_AUTHOR');
    expect(xmpAndVendor).not.toContain('ICC_PROFILE_DATA');
  });

  it('strips PNG eXIf, tEXt, tIME, and XMP iTXt chunks while preserving IHDR/IDAT/IEND', () => {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const ihdr = buildPngChunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
    const exif = buildPngChunk('eXIf', asciiBytes('MM_GPS_COORDS'));
    const text = buildPngChunk('tEXt', asciiBytes('Author\0Jagan'));
    const xmp = buildPngChunk(
      'iTXt',
      asciiBytes('XML:com.adobe.xmp\0\0\0\0\0<xmp/>'),
    );
    const iccp = buildPngChunk('iCCP', asciiBytes('sRGB_PROFILE'));
    const idat = buildPngChunk('IDAT', [0x78, 0x9c, 0x01, 0x02]);
    const iend = buildPngChunk('IEND', []);

    const png = new Uint8Array([
      ...pngSig,
      ...ihdr,
      ...exif,
      ...text,
      ...xmp,
      ...iccp,
      ...idat,
      ...iend,
    ]);

    const defaultClean = stripPngMetadataChunks(png, {
      stripExif: true,
      stripXmp: true,
      stripApp13: true,
      stripVendorAppSegments: false,
    });
    const defaultText = bytesToLatin1(defaultClean);

    expect(defaultText).not.toContain('MM_GPS_COORDS');
    expect(defaultText).not.toContain('Author');
    expect(defaultText).not.toContain('<xmp/>');
    expect(defaultText).toContain('sRGB_PROFILE');
    expect(defaultText).toContain('IHDR');
    expect(defaultText).toContain('IDAT');
    expect(defaultText).toContain('IEND');
    expect(defaultClean.byteLength).toBeLessThan(png.byteLength);

    const paranoidText = bytesToLatin1(
      stripPngMetadataChunks(png, { stripVendorAppSegments: true }),
    );
    expect(paranoidText).not.toContain('sRGB_PROFILE');
  });

  it('scrubs JPEG by magic bytes even if filename has no image extension', () => {
    const exifPayload = [
      ...asciiBytes('Exif\0\0'),
      ...asciiBytes('CAM_SERIAL'),
    ];
    const jpeg = new Uint8Array([
      0xff,
      0xd8,
      ...buildJpegSegment(0xe1, exifPayload),
      0xff,
      0xda,
      0x00,
      0x02,
      0xff,
      0xd9,
    ]);

    const result = scrubAssetMetadata(
      {
        name: 'mystery_blob',
        category: 'document',
        sizeBytes: jpeg.byteLength,
      },
      jpeg,
      { cleanSuffix: '_clean' },
    );

    expect(result.scrubbed).toBe(true);
    expect(result.formatId).toBe('jpeg');
    expect(result.fileName).toBe('mystery_blob_clean');
    expect(result.bytesSaved).toBeGreaterThan(0);
  });

  it('supports registering and unregistering custom pluggable scrubbers', () => {
    const magic = asciiBytes('PRO!');
    registerMetadataScrubber({
      id: 'test-pro',
      label: 'Test Pro',
      matchesBytes: b =>
        b.length >= 4 && b[0] === magic[0] && b[3] === magic[3],
      scrub: b => b.subarray(0, 4),
    });

    try {
      const sample = new Uint8Array([...magic, 1, 2, 3, 4]);
      const result = scrubAssetMetadata(
        {
          name: 'clip.pro',
          category: 'document',
          sizeBytes: sample.byteLength,
        },
        sample,
      );
      expect(result.scrubbed).toBe(true);
      expect(result.formatId).toBe('test-pro');
      expect(result.cleanedSizeBytes).toBe(4);
      expect(result.bytesSaved).toBe(4);
    } finally {
      unregisterMetadataScrubber('test-pro');
    }

    const afterUnregister = scrubAssetMetadata(
      { name: 'clip.pro', category: 'document', sizeBytes: 8 },
      new Uint8Array([...magic, 1, 2, 3, 4]),
    );
    expect(afterUnregister.scrubbed).toBe(false);
    expect(afterUnregister.formatId).toBe('passthrough');
  });

  it('generates bounded Base64 previews and wraps lines at 76 chars', () => {
    const sample = new Uint8Array(500).fill(65);
    const preview = encodeBytesPreviewToBase64(sample, 64);
    expect(preview.length).toBe(64);

    const wrapped = wrapBase64Lines('A'.repeat(160), 76);
    expect(wrapped.split('\n').map(line => line.length)).toEqual([76, 76, 8]);
  });
});
