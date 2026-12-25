import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { setClipboardAdapter } from './localClipboard';
import { setLocalFileExporterAdapter } from './localFileExporter';
import {
  setLocalFilePickerAdapter,
  setMultiLocalFilePickerAdapter,
  type PickedLocalFile,
} from './localFilePicker';
import { setLocalFileSharerAdapter } from './localSharer';

let nativeAdaptersRegistered = false;

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[\\/:*?"<>|]/g, '_');
  return cleaned || `b64_${Date.now()}.bin`;
}

function tryDeleteCachedUri(uri: string): void {
  try {
    const cachedFile = new File(uri);
    if (cachedFile.exists) {
      cachedFile.delete();
    }
  } catch {
    // Ignore cleanup errors for content:// URIs or already-removed files
  }
}

async function pickNativeFiles(multiple: boolean): Promise<PickedLocalFile[]> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      multiple,
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return [];
    }

    const picked: PickedLocalFile[] = [];
    for (const asset of result.assets) {
      const sourceFile = new File(asset.uri);
      const bytes = await sourceFile.bytes();
      picked.push({
        name: asset.name || `file_${Date.now()}`,
        mimeType: asset.mimeType || 'application/octet-stream',
        sizeBytes: asset.size ?? bytes.byteLength,
        bytes,
      });
      // Wipe temporary cache copy so original metadata doesn't linger on flash
      tryDeleteCachedUri(asset.uri);
    }

    return picked;
  } catch {
    return [];
  }
}

async function writeTempCacheFile(
  fileName: string,
  bytes: Uint8Array,
): Promise<File> {
  const safeName = sanitizeFileName(fileName);
  const target = new File(Paths.cache, safeName);
  target.create({ overwrite: true });
  target.write(bytes);
  return target;
}

async function shareNativeFile(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
): Promise<boolean> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    return false;
  }

  const tempFile = await writeTempCacheFile(fileName, bytes);
  await Sharing.shareAsync(tempFile.uri, {
    mimeType: mimeType || 'application/octet-stream',
    dialogTitle: `Share ${fileName}`,
  });
  return true;
}

async function exportNativeFile(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
): Promise<boolean> {
  const safeName = sanitizeFileName(fileName);
  const resolvedMime = mimeType || 'application/octet-stream';

  // Primary: Android SAF directory picker (lets user save directly to Downloads/folder)
  if (typeof Directory.pickDirectoryAsync === 'function') {
    try {
      const targetDir = await Directory.pickDirectoryAsync();
      if (!targetDir) {
        return false;
      }
      const createdFile = targetDir.createFile(safeName, resolvedMime);
      createdFile.write(bytes);
      return true;
    } catch {
      // User cancelled or SAF unavailable; fall through to native share/save sheet
    }
  }

  // Fallback: Write to cache and open native Share / Save sheet
  return shareNativeFile(safeName, resolvedMime, bytes);
}

export function registerNativeFileAdapters(): void {
  if (nativeAdaptersRegistered) {
    return;
  }
  nativeAdaptersRegistered = true;

  setMultiLocalFilePickerAdapter(() => pickNativeFiles(true));
  setLocalFilePickerAdapter(async () => {
    const files = await pickNativeFiles(false);
    return files[0] ?? null;
  });

  setLocalFileExporterAdapter(({ fileName, mimeType, bytes }) =>
    exportNativeFile(fileName, mimeType, bytes),
  );

  setClipboardAdapter(async text => {
    await Clipboard.setStringAsync(text);
    return true;
  });

  setLocalFileSharerAdapter(({ fileName, mimeType, bytes }) =>
    shareNativeFile(fileName, mimeType, bytes),
  );
}

/** Exposed for unit tests to reset registration state cleanly. */
export function resetNativeFileAdaptersForTest(): void {
  nativeAdaptersRegistered = false;
}
