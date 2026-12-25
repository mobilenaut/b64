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
  toLoadedBinaryFile,
  type PickedLocalFile,
} from '../localFilePicker';
import { setLocalFileSharerAdapter, shareLocalFile } from '../localSharer';

describe('platform adapter bridges', () => {
  afterEach(() => {
    setLocalFilePickerAdapter(null);
    setMultiLocalFilePickerAdapter(null);
    setLocalFileExporterAdapter(null);
    setClipboardAdapter(null);
    setLocalFileSharerAdapter(null);
  });

  it('returns safe defaults when no adapters are registered', async () => {
    expect(await pickLocalFile()).toBeNull();
    expect(await pickLocalFiles()).toEqual([]);
    expect(
      await exportLocalFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([1]),
      }),
    ).toBe(false);
    expect(await copyTextToClipboard('hello')).toBe(false);
    expect(
      await shareLocalFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([1]),
      }),
    ).toBe(false);
  });

  it('normalizes missing MIME types and falls back between single/multi pickers', async () => {
    const mockFile: PickedLocalFile = {
      name: 'shot.png',
      mimeType: '   ',
      sizeBytes: 3,
      bytes: new Uint8Array([1, 2, 3]),
    };

    setMultiLocalFilePickerAdapter(async () => [mockFile]);
    const single = await pickLocalFile();
    expect(single?.mimeType).toBe('image/png');

    setMultiLocalFilePickerAdapter(null);
    setLocalFilePickerAdapter(async () => mockFile);
    const batch = await pickLocalFiles();
    expect(batch).toHaveLength(1);
    expect(batch[0].mimeType).toBe('image/png');

    const loaded = toLoadedBinaryFile(batch[0]);
    expect(loaded.name).toBe('shot.png');
    expect(loaded.mimeType).toBe('image/png');
  });

  it('guards empty clipboard text and swallows adapter errors safely', async () => {
    setClipboardAdapter(async () => true);
    expect(await copyTextToClipboard('')).toBe(false);
    expect(await copyTextToClipboard('SGVsbG8=')).toBe(true);

    setClipboardAdapter(async () => {
      throw new Error('denied');
    });
    expect(await copyTextToClipboard('SGVsbG8=')).toBe(false);

    setLocalFileSharerAdapter(async () => {
      throw new Error('cancelled');
    });
    expect(
      await shareLocalFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([1]),
      }),
    ).toBe(false);
  });
});
