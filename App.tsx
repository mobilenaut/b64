import React, { useCallback, useRef, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from './src/app/AppShell';
import {
  CodecTab,
  type LoadedBinaryFile,
} from './src/shared/features/codec/CodecTab';
import {
  FilesTab,
  type SessionOutputItem,
} from './src/shared/features/files/FilesTab';
import {
  ScrubTab,
  type ScrubQueueFile,
} from './src/shared/features/scrub/ScrubTab';
import {
  SettingsPanel,
  type B64SettingsState,
} from './src/shared/features/settings/SettingsPanel';
import { detectFileCategory } from './src/shared/models/fileAsset';
import {
  encodeBytesPreviewToBase64,
  encodeBytesToBase64,
} from './src/shared/services/binaryBase64Service';
import { copyTextToClipboard } from './src/shared/services/localClipboard';
import { exportLocalFile } from './src/shared/services/localFileExporter';
import {
  pickLocalFile,
  pickLocalFiles,
  toLoadedBinaryFile,
  type PickedLocalFile,
} from './src/shared/services/localFilePicker';
import { shareLocalFile } from './src/shared/services/localSharer';
import {
  scrubAssetMetadata,
  type JpegStripOptions,
} from './src/shared/services/metadataScrubberService';

const DEFAULT_SETTINGS: B64SettingsState = {
  cleanSuffix: '_clean',
  stripMetadataSegments: true,
  trimWhitespaceDefault: true,
  wrapBase64Lines: false,
};

const delay = (ms: number) =>
  new Promise<void>(resolve => {
    setTimeout(resolve, ms);
  });

export default function App() {
  const [settings, setSettings] = useState<B64SettingsState>(DEFAULT_SETTINGS);
  const [scrubQueue, setScrubQueue] = useState<ScrubQueueFile[]>([]);
  const [sessionFiles, setSessionFiles] = useState<SessionOutputItem[]>([]);

  const pickedByIdRef = useRef(new Map<string, PickedLocalFile>());
  const nextIdRef = useRef(1);

  const createFileId = useCallback((prefix: string) => {
    const id = `${prefix}_${Date.now()}_${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  }, []);

  const buildStripOptions = useCallback(
    (enabledIds: string[]): JpegStripOptions => {
      const enabled = settings.stripMetadataSegments;
      return {
        stripExif: enabled && enabledIds.includes('exif'),
        stripXmp: enabled && enabledIds.includes('xmp'),
        stripApp13: enabled && enabledIds.includes('iptc'),
        stripComments: enabled && enabledIds.includes('comments'),
        stripVendorAppSegments: enabled && enabledIds.includes('appOther'),
        cleanSuffix: settings.cleanSuffix,
      };
    },
    [settings.cleanSuffix, settings.stripMetadataSegments],
  );

  const scrubQueuedFile = useCallback(
    (file: ScrubQueueFile, enabledIds: string[]) => {
      const picked = pickedByIdRef.current.get(file.id);
      const rawBytes = picked?.bytes ?? new Uint8Array(0);
      const mimeType =
        picked?.mimeType || file.mimeType || 'application/octet-stream';
      const category = detectFileCategory(file.name, mimeType);
      const result = scrubAssetMetadata(
        { name: file.name, category, sizeBytes: rawBytes.byteLength },
        rawBytes,
        buildStripOptions(enabledIds),
      );
      return { result, mimeType };
    },
    [buildStripOptions],
  );

  const handlePickScrubFiles = useCallback(async (): Promise<
    ScrubQueueFile[]
  > => {
    const picked = await pickLocalFiles();
    if (picked.length === 0) {
      return [];
    }

    const nextMap = new Map<string, PickedLocalFile>();
    const queueItems: ScrubQueueFile[] = picked.map(file => {
      const id = createFileId('pick');
      nextMap.set(id, file);
      return {
        id,
        name: file.name,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
      };
    });

    pickedByIdRef.current = nextMap;
    return queueItems;
  }, [createFileId]);

  const handleQueueChange = useCallback((nextQueue: ScrubQueueFile[]) => {
    setScrubQueue(nextQueue);
    const activeIds = new Set(nextQueue.map(item => item.id));
    for (const id of pickedByIdRef.current.keys()) {
      if (!activeIds.has(id)) {
        pickedByIdRef.current.delete(id);
      }
    }
  }, []);

  const handleSaveCleanBatch = useCallback(
    (files: ScrubQueueFile[], enabledIds: string[]) => {
      const timestamp = new Date().toLocaleTimeString();
      const created: SessionOutputItem[] = files.map(file => {
        const { result, mimeType } = scrubQueuedFile(file, enabledIds);
        return {
          id: createFileId('out'),
          fileName: result.fileName,
          mimeType,
          sizeBytes: result.cleanedSizeBytes,
          bytesSaved: result.bytesSaved,
          bytes: result.cleanedBytes,
          base64Preview: encodeBytesPreviewToBase64(result.cleanedBytes, 120),
          createdAt: timestamp,
        };
      });

      setSessionFiles(prev => [...created, ...prev]);
    },
    [createFileId, scrubQueuedFile],
  );

  const handleCopyPrimaryScrubBase64 = useCallback(
    async (file: ScrubQueueFile, enabledIds: string[]): Promise<boolean> => {
      const { result } = scrubQueuedFile(file, enabledIds);
      const b64 = encodeBytesToBase64(result.cleanedBytes, {
        wrapLines: settings.wrapBase64Lines,
      });
      return copyTextToClipboard(b64);
    },
    [scrubQueuedFile, settings.wrapBase64Lines],
  );

  const handleSharePrimaryScrub = useCallback(
    async (file: ScrubQueueFile, enabledIds: string[]): Promise<boolean> => {
      const { result, mimeType } = scrubQueuedFile(file, enabledIds);
      return shareLocalFile({
        fileName: result.fileName,
        mimeType,
        bytes: result.cleanedBytes,
      });
    },
    [scrubQueuedFile],
  );

  const handleLoadCodecFile =
    useCallback(async (): Promise<LoadedBinaryFile | null> => {
      const picked = await pickLocalFile();
      return picked ? toLoadedBinaryFile(picked) : null;
    }, []);

  const handleSaveDecodedBinary = useCallback(
    (file: LoadedBinaryFile) => {
      const item: SessionOutputItem = {
        id: createFileId('dec'),
        fileName: file.name,
        mimeType: file.mimeType,
        sizeBytes: file.bytes.byteLength,
        bytes: file.bytes,
        base64Preview: encodeBytesPreviewToBase64(file.bytes, 120),
        createdAt: new Date().toLocaleTimeString(),
      };
      setSessionFiles(prev => [item, ...prev]);
    },
    [createFileId],
  );

  const handleExportItem = useCallback(async (item: SessionOutputItem) => {
    return exportLocalFile({
      fileName: item.fileName,
      mimeType: item.mimeType,
      bytes: item.bytes,
    });
  }, []);

  const handleExportAll = useCallback(
    async (items: SessionOutputItem[]) => {
      let exportedCount = 0;
      for (let i = 0; i < items.length; i += 1) {
        const ok = await handleExportItem(items[i]);
        if (ok) {
          exportedCount += 1;
        }
        if (i + 1 < items.length) {
          await delay(150);
        }
      }
      return exportedCount;
    },
    [handleExportItem],
  );

  const handleCopySessionBase64 = useCallback(
    async (item: SessionOutputItem): Promise<boolean> => {
      const b64 = encodeBytesToBase64(item.bytes, {
        wrapLines: settings.wrapBase64Lines,
      });
      return copyTextToClipboard(b64);
    },
    [settings.wrapBase64Lines],
  );

  const handleShareSessionItem = useCallback(
    async (item: SessionOutputItem): Promise<boolean> => {
      return shareLocalFile({
        fileName: item.fileName,
        mimeType: item.mimeType,
        bytes: item.bytes,
      });
    },
    [],
  );

  return (
    <SafeAreaProvider>
      <AppShell
        renderScrubTab={() => (
          <ScrubTab
            queue={scrubQueue}
            cleanSuffix={settings.cleanSuffix}
            stripEnabled={settings.stripMetadataSegments}
            onQueueChange={handleQueueChange}
            onPickLocalFiles={handlePickScrubFiles}
            onSaveCleanBatch={handleSaveCleanBatch}
            onCopyBase64={handleCopyPrimaryScrubBase64}
            onShareClean={handleSharePrimaryScrub}
          />
        )}
        renderCodecTab={() => (
          <CodecTab
            defaultTrimWhitespace={settings.trimWhitespaceDefault}
            wrapLines={settings.wrapBase64Lines}
            onLoadFile={handleLoadCodecFile}
            onCopyOutput={copyTextToClipboard}
            onSaveDecodedBinary={handleSaveDecodedBinary}
          />
        )}
        renderFilesTab={() => (
          <FilesTab
            items={sessionFiles}
            onExportItem={handleExportItem}
            onExportAll={handleExportAll}
            onCopyBase64={handleCopySessionBase64}
            onShareItem={handleShareSessionItem}
            onRemoveItem={id =>
              setSessionFiles(prev => prev.filter(item => item.id !== id))
            }
            onClearAll={() => setSessionFiles([])}
          />
        )}
        renderSettingsContent={() => (
          <SettingsPanel value={settings} onChange={setSettings} />
        )}
      />
    </SafeAreaProvider>
  );
}
