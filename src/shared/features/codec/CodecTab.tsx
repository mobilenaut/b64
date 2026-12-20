import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  decodeBase64ToAssetBytes,
  encodeAssetBytesToBase64,
  encodeAssetTextToBase64,
  validateAndDecodeBase64,
} from '../../models/base64CodecModel';

export interface LoadedBinaryFile {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface CodecTabProps {
  onLoadFile?: () => Promise<LoadedBinaryFile | null>;
  onCopyOutput?: (value: string) => void;
}

export function CodecTab({ onLoadFile, onCopyOutput }: CodecTabProps) {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [trimWhitespace, setTrimWhitespace] = useState(true);
  const [loadedFile, setLoadedFile] = useState<LoadedBinaryFile | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputStats = useMemo(() => {
    if (loadedFile) {
      return `${loadedFile.name} • ${loadedFile.bytes.length} bytes`;
    }
    return `${inputText.length} chars`;
  }, [inputText.length, loadedFile]);

  const handleLoadFile = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!onLoadFile) {
      setErrorMessage('File loader is not wired yet.');
      return;
    }

    const picked = await onLoadFile();
    if (!picked) return;

    setLoadedFile(picked);
    const { encoded, summary } = encodeAssetBytesToBase64(
      { name: picked.name, mimeType: picked.mimeType },
      picked.bytes,
    );
    setInputText(encoded);
    setOutputText(encoded);
    setStatusMessage(
      `Loaded ${summary.cleanFileName} (${summary.mimeType}, ${summary.encodedLength} b64 chars).`,
    );
  };

  const handleEncode = () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (loadedFile && inputText.length === 0) {
      const { encoded, summary } = encodeAssetBytesToBase64(
        { name: loadedFile.name, mimeType: loadedFile.mimeType },
        loadedFile.bytes,
      );
      setOutputText(encoded);
      setStatusMessage(`Encoded ${summary.fileName} to Base64.`);
      return;
    }

    const { encoded, summary } = encodeAssetTextToBase64(
      {
        name: loadedFile?.name ?? 'input.txt',
        mimeType: loadedFile?.mimeType ?? 'text/plain',
      },
      inputText,
    );
    setOutputText(encoded);
    setStatusMessage(`Encoded UTF-8 text (${summary.encodedLength} chars).`);
  };

  const handleDecode = () => {
    setErrorMessage(null);
    setStatusMessage(null);

    const textResult = validateAndDecodeBase64(inputText, { trimWhitespace });
    if (textResult.valid) {
      setOutputText(textResult.decodedText ?? '');
      setStatusMessage('Decoded Base64 to UTF-8 text.');
      return;
    }

    const bytesResult = decodeBase64ToAssetBytes(inputText, { trimWhitespace });
    if (bytesResult.ok) {
      setOutputText(`[Binary payload: ${bytesResult.bytes.length} bytes]`);
      setStatusMessage('Decoded Base64 to raw binary bytes.');
      return;
    }

    setErrorMessage(
      textResult.error || bytesResult.error || 'Invalid Base64 payload.',
    );
  };

  const handleClear = () => {
    setLoadedFile(null);
    setInputText('');
    setOutputText('');
    setErrorMessage(null);
    setStatusMessage('Cleared codec buffers.');
  };

  const handleCopy = () => {
    if (!outputText) return;
    onCopyOutput?.(outputText);
    setStatusMessage('Copied output to clipboard.');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Input Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Input</Text>
          <Pressable
            onPress={() => void handleLoadFile()}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Load File</Text>
          </Pressable>
        </View>

        <Text style={styles.meta}>{inputStats}</Text>

        <TextInput
          value={inputText}
          onChangeText={next => {
            setLoadedFile(null);
            setInputText(next);
          }}
          placeholder="Paste text or Base64 payload..."
          placeholderTextColor="#7A746B"
          multiline
          textAlignVertical="top"
          style={styles.input}
        />

        <View style={styles.toggleRow}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Trim Whitespace</Text>
            <Text style={styles.toggleHint}>
              Ignore spaces &amp; line breaks
            </Text>
          </View>
          <Switch value={trimWhitespace} onValueChange={setTrimWhitespace} />
        </View>

        <View style={styles.actionRow}>
          <Pressable onPress={handleEncode} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Encode</Text>
          </Pressable>
          <Pressable onPress={handleDecode} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Decode</Text>
          </Pressable>
          <Pressable onPress={handleClear} style={styles.ghostBtn}>
            <Text style={styles.ghostBtnText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      {/* Output Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Output</Text>
          <Pressable
            onPress={handleCopy}
            disabled={!outputText}
            style={[styles.secondaryBtn, !outputText && styles.disabledBtn]}
          >
            <Text style={styles.secondaryBtnText}>Copy</Text>
          </Pressable>
        </View>

        {errorMessage ? (
          <Text style={styles.errorText}>{errorMessage}</Text>
        ) : null}
        {statusMessage ? (
          <Text style={styles.statusText}>{statusMessage}</Text>
        ) : null}

        <TextInput
          value={outputText}
          editable={false}
          multiline
          textAlignVertical="top"
          placeholder="Result appears here..."
          placeholderTextColor="#7A746B"
          style={[styles.input, styles.outputBox]}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: '#5C574F',
  },
  meta: {
    fontSize: 12,
    color: '#5C574F',
  },
  input: {
    minHeight: 132,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CFC8BA',
    backgroundColor: '#F6F2E9',
    padding: 12,
    fontSize: 13,
    color: '#1E1C18',
  },
  outputBox: {
    minHeight: 112,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  toggleCopy: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1C18',
  },
  toggleHint: {
    fontSize: 12,
    color: '#5C574F',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#1E1C18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#F6F2E9',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F6F2E9',
    borderWidth: 1,
    borderColor: '#C8C2B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#1E1C18',
    fontWeight: '700',
    fontSize: 13,
  },
  ghostBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#E5E1D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: '#1E1C18',
    fontWeight: '600',
    fontSize: 14,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E6F43',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A62626',
  },
});
