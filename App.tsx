import React, { useCallback, useRef, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { AppShell } from './src/app/AppShell';
import { CodecTab } from './src/shared/features/codec/CodecTab';
import {
  FilesTab,
  type SessionOutputItem,
} from './src/shared/features/files/FilesTab';
import { ScrubTab } from './src/shared/features/scrub/ScrubTab';
import {
  SettingsPanel,
  type B64SettingsState,
} from './src/shared/features/settings/SettingsPanel';
import { encodeAssetBytesToBase64 } from './src/shared/models/base64CodecModel';
import { exportLocalFile } from './src/shared/services/localFileExporter';
import {
  pickLocalFile,
  toLoadedBinaryFile,
  type PickedLocalFile,
} from './src/shared/services/localFilePicker';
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
  const [sessionFiles, setSessionFiles] = useState<SessionOutputItem[]>([]);
  const lastPickedScrubRef = useRef<PickedLocalFile | null>(null);

  const handlePickForScrub = useCallback(async () => {
    const picked = await pickLocalFile();
    if (!picked) {
      return null;
    }

    lastPickedScrubRef.current = picked;

    return {
      name: picked.name,
      mimeType: picked.mimeType,
      sizeBytes: picked.bytes.byteLength,
    };
  }, []);

  const handleLoadForCodec = useCallback(async () => {
    const picked = await pickLocalFile();
    return picked ? toLoadedBinaryFile(picked) : null;
  }, []);

  const handleSaveClean = useCallback(
    (fileName: string, _enabledIds: string[]) => {
      const picked = lastPickedScrubRef.current;
      if (!picked) {
        return;
      }

      const { encoded, summary } = encodeAssetBytesToBase64(
        { name: fileName, mimeType: picked.mimeType },
        picked.bytes,
      );

      const id = `${Date.now()}_${fileName}`;
      const nextItem: SessionOutputItem = {
        id,
        fileName: summary.fileName,
        mimeType: summary.mimeType,
        sizeBytes: picked.bytes.byteLength,
        bytes: picked.bytes,
        base64Preview: encoded.slice(0, 120),
        base64Payload: encoded,
        createdAt: new Date().toLocaleTimeString(),
      };
      setSessionFiles(prev => [nextItem, ...prev]);
    },
    [],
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
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={paperTheme.colors.paperBackground}
      />
      <AppShell
        renderScrubTab={() => (
          <ScrubTab
            onPickLocalFile={handlePickForScrub}
            onSaveClean={handleSaveClean}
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
