import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { copyTextToClipboard, setClipboardAdapter } from '../localClipboard';
import {
  exportLocalFile,
  setLocalFileExporterAdapter,
} from '../localFileExporter';
import {
  pickLocalFile,
  pickLocalFiles,
  setLocalFilePickerAdapter,
  setMultiLocalFilePickerAdapter,
} from '../localFilePicker';
import { setLocalFileSharerAdapter, shareLocalFile } from '../localSharer';
import {
  registerNativeFileAdapters,
  resetNativeFileAdaptersForTest,
} from '../nativeFileAdapters';

const mockFileBytes = jest.fn<Promise<Uint8Array>, []>();
const mockFileDelete = jest.fn<void, []>();
const mockFileCreate = jest.fn<void, [{ overwrite?: boolean }?]>();
const mockFileWrite = jest.fn<void, [Uint8Array]>();
const mockSafCreateFile = jest.fn<
  { write: jest.Mock<void, [Uint8Array]> },
  [string, string]
>();
const mockPickDirectoryAsync = jest.fn<
  Promise<{ createFile: typeof mockSafCreateFile } | null>,
  []
>();

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    exists = true;

    constructor(baseOrUri: string, name?: string) {
      this.uri = name ? `${baseOrUri}/${name}` : baseOrUri;
    }

    bytes() {
      return mockFileBytes();
    }

    delete() {
      mockFileDelete();
    }

    create(opts?: { overwrite?: boolean }) {
      mockFileCreate(opts);
    }

    write(data: Uint8Array) {
      mockFileWrite(data);
    }
  }

  return {
    Paths: { cache: 'file:///cache' },
    File: MockFile,
    Directory: {
      pickDirectoryAsync: () => mockPickDirectoryAsync(),
    },
  };
});

describe('nativeFileAdapters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetNativeFileAdaptersForTest();
    registerNativeFileAdapters();
  });

  afterEach(() => {
    setLocalFilePickerAdapter(null);
    setMultiLocalFilePickerAdapter(null);
    setLocalFileExporterAdapter(null);
    setClipboardAdapter(null);
    setLocalFileSharerAdapter(null);
    resetNativeFileAdaptersForTest();
  });

  it('picks multiple files via SAF, reads bytes, and deletes cached copies', async () => {
    const sampleBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    mockFileBytes.mockResolvedValue(sampleBytes);
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/photo.jpg',
          name: 'photo.jpg',
          mimeType: 'image/jpeg',
          size: 4,
        },
      ],
    });

    const files = await pickLocalFiles();
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('photo.jpg');
    expect(files[0].mimeType).toBe('image/jpeg');
    expect(Array.from(files[0].bytes)).toEqual([0xff, 0xd8, 0xff, 0xd9]);
    expect(mockFileDelete).toHaveBeenCalledTimes(1);
  });

  it('returns null/empty array when document picker is canceled', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: null,
    });

    expect(await pickLocalFile()).toBeNull();
    expect(await pickLocalFiles()).toEqual([]);
  });

  it('exports files directly to a SAF-picked directory', async () => {
    const safWrite = jest.fn<void, [Uint8Array]>();
    mockSafCreateFile.mockReturnValue({ write: safWrite });
    mockPickDirectoryAsync.mockResolvedValue({
      createFile: mockSafCreateFile,
    });

    const payload = new Uint8Array([1, 2, 3]);
    const ok = await exportLocalFile({
      fileName: 'shot_clean.png',
      mimeType: 'image/png',
      bytes: payload,
    });

    expect(ok).toBe(true);
    expect(mockSafCreateFile).toHaveBeenCalledWith(
      'shot_clean.png',
      'image/png',
    );
    expect(safWrite).toHaveBeenCalledWith(payload);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('falls back to native Share Sheet when SAF directory picker throws', async () => {
    mockPickDirectoryAsync.mockRejectedValue(new Error('SAF unavailable'));
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);

    const payload = new Uint8Array([9, 8, 7]);
    const ok = await exportLocalFile({
      fileName: 'clean:file?.jpg',
      mimeType: 'image/jpeg',
      bytes: payload,
    });

    expect(ok).toBe(true);
    expect(mockFileCreate).toHaveBeenCalledWith({ overwrite: true });
    expect(mockFileWrite).toHaveBeenCalledWith(payload);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/clean_file_.jpg',
      {
        mimeType: 'image/jpeg',
        dialogTitle: 'Share clean_file_.jpg',
      },
    );
  });

  it('shares files natively and returns false when sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    expect(
      await shareLocalFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([1]),
      }),
    ).toBe(false);

    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(true);
    expect(
      await shareLocalFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([1]),
      }),
    ).toBe(true);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  it('copies Base64 text using expo-clipboard', async () => {
    const ok = await copyTextToClipboard('SGVsbG8=');
    expect(ok).toBe(true);
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('SGVsbG8=');
  });
});
