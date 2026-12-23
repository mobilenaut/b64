import React, { useCallback, useRef, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from './src/app/AppShell';
import { CodecTab } from './src/shared/features/codec/CodecTab';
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
import { encodeAssetBytesToBase64 } from './src/shared/models/base64CodecModel';
import { detectFileCategory } from './src/shared/models/fileAsset';
import { exportLocalFile } from './src/shared/services/localFileExporter';
import {
  pickLocalFile,
  pickLocalFiles,
  toLoadedBinaryFile,
  type PickedLocalFile,
} from './src/shared/services/localFilePicker';
import {
  scrubAssetMetadata,
  type JpegStripOptions,
} from './src/shared/services/metadataScrubberService';
import { paperTheme } from './src/shared/theme/paperTheme';

const INITIAL_SETTINGS: B64SettingsState = {
  cleanSuffix: '_clean',
  stripJpegAppSegments: true,
  trimWhitespaceDefault: true,
  wrapBase64Lines: false,
  sessionOnlyStorage: true,
};

const App = (): React.ReactElement => {
  const [settings, setSettings] = useState<B64SettingsState>(INITIAL_SETTINGS);
  const [scrubQueue, setScrubQueue] = useState<ScrubQueueFile[]>([]);
  const [sessionFiles, setSessionFiles] = useState<SessionOutputItem[]>([]);
  const pickedByNameRef = useRef(new Map<string, PickedLocalFile>());

  const handlePickForScrubBatch = useCallback(async () => {
    const pickedList = await pickLocalFiles();
    if (pickedList.length === 0) {
      return [];
    }

    const nextMap = new Map<string, PickedLocalFile>();
    for (const picked of pickedList) {
      nextMap.set(picked.name, picked);
    }
    pickedByNameRef.current = nextMap;

    const nextQueue: ScrubQueueFile[] = pickedList.map(picked => ({
      name: picked.name,
      mimeType: picked.mimeType,
      sizeBytes: picked.bytes.byteLength,
    }));
    setScrubQueue(nextQueue);
    return nextQueue;
  }, []);

  const handleScrubQueueChange = useCallback((nextQueue: ScrubQueueFile[]) => {
    setScrubQueue(nextQueue);
    if (nextQueue.length === 0) {
      pickedByNameRef.current.clear();
    }
  }, []);

  const handleLoadForCodec = useCallback(async () => {
    const picked = await pickLocalFile();
    return picked ? toLoadedBinaryFile(picked) : null;
  }, []);

  const handleSaveCleanBatch = useCallback(
    (files: ScrubQueueFile[], enabledIds: string[]) => {
      const stripOptions: JpegStripOptions = settings.stripJpegAppSegments
        ? {
            stripApp1:
              enabledIds.includes('exif') || enabledIds.includes('xmp'),
            stripApp13: enabledIds.includes('iptc'),
            stripVendorAppSegments: enabledIds.includes('appOther'),
          }
        : {
            stripApp1: false,
            stripApp13: false,
            stripVendorAppSegments: false,
          };

      const createdItems: SessionOutputItem[] = [];
      const nowLabel = new Date().toLocaleTimeString();

      files.forEach((file, index) => {
        const picked = pickedByNameRef.current.get(file.name);
        if (!picked) {
          return;
        }

        const category = detectFileCategory(picked.name, picked.mimeType);
        const scrubbed = scrubAssetMetadata(
          {
            name: picked.name,
            category,
            sizeBytes: picked.bytes.byteLength,
          },
          picked.bytes,
          stripOptions,
        );

        const { encoded, summary } = encodeAssetBytesToBase64(
          { name: scrubbed.fileName, mimeType: picked.mimeType },
          scrubbed.cleanedBytes,
        );

        createdItems.push({
          id: `${Date.now()}_${index}_${scrubbed.fileName}`,
          fileName: summary.fileName,
          mimeType: summary.mimeType,
          sizeBytes: scrubbed.cleanedBytes.byteLength,
          bytes: scrubbed.cleanedBytes,
          base64Preview: encoded.slice(0, 120),
          base64Payload: encoded,
          createdAt: nowLabel,
        });
      });

      if (createdItems.length > 0) {
        setSessionFiles(prev => [...createdItems.reverse(), ...prev]);
      }
    },
    [settings.stripJpegAppSegments],
  );

  const handleExportSessionFile = useCallback(
    async (item: SessionOutputItem) => {
      return exportLocalFile({
        fileName: item.fileName,
        mimeType: item.mimeType,
        bytes: item.bytes,
      });
    },
    [],
  );

  const handleRemoveSessionFile = useCallback((id: string) => {
    setSessionFiles(prev => prev.filter(item => item.id !== id));
  }, []);

  const handleClearSessionFiles = useCallback(() => {
    setSessionFiles([]);
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={paperTheme.colors.paperBackground}
        />
        <AppShell
          renderScrubTab={() => (
            <ScrubTab
              queue={scrubQueue}
              onQueueChange={handleScrubQueueChange}
              onPickLocalFiles={handlePickForScrubBatch}
              onSaveCleanBatch={handleSaveCleanBatch}
            />
          )}
          renderCodecTab={() => <CodecTab onLoadFile={handleLoadForCodec} />}
          renderFilesTab={() => (
            <FilesTab
              items={sessionFiles}
              onExportItem={handleExportSessionFile}
              onRemoveItem={handleRemoveSessionFile}
              onClearAll={handleClearSessionFiles}
            />
          )}
          renderSettingsContent={() => (
            <SettingsPanel value={settings} onChange={setSettings} />
          )}
        />
      </View>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: '100%',
    backgroundColor: paperTheme.colors.paperBackground,
  },
});

export default App;
