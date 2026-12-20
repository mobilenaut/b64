import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  buildCleanFileName,
  detectFileCategory,
  getFileExtension,
} from '../../models/fileAsset';
import { isMetadataScrubSupported } from '../../models/base64CodecModel';

export interface MetadataSegmentOption {
  id: string;
  label: string;
  detail: string;
  enabled: boolean;
}

const DEFAULT_SEGMENTS: MetadataSegmentOption[] = [
  {
    id: 'exif',
    label: 'APP1 EXIF / GPS',
    detail: 'Camera & coordinates',
    enabled: true,
  },
  {
    id: 'xmp',
    label: 'APP1 XMP',
    detail: 'Edit history & sidecars',
    enabled: true,
  },
  {
    id: 'iptc',
    label: 'APP13 IPTC',
    detail: 'Author & copyright tags',
    enabled: true,
  },
  {
    id: 'appOther',
    label: 'APP2–APP15',
    detail: 'ICC profiles & vendor markers',
    enabled: false,
  },
];

interface ScrubTabProps {
  onPickLocalFile?: () => Promise<{
    name: string;
    mimeType: string;
    sizeBytes: number;
  } | null>;
  onSaveClean?: (fileName: string, enabledIds: string[]) => void;
  onCopyBase64?: (fileName: string) => void;
  onShareClean?: (fileName: string) => void;
}

export function ScrubTab({
  onPickLocalFile,
  onSaveClean,
  onCopyBase64,
  onShareClean,
}: ScrubTabProps) {
  const [fileName, setFileName] = useState<string>('IMG_20261220_01.JPG');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [sizeBytes, setSizeBytes] = useState<number>(2_410_000);
  const [segments, setSegments] =
    useState<MetadataSegmentOption[]>(DEFAULT_SEGMENTS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const extension = useMemo(() => getFileExtension(fileName), [fileName]);
  const category = useMemo(
    () => detectFileCategory(fileName, mimeType),
    [fileName, mimeType],
  );
  const scrubSupported = useMemo(
    () => isMetadataScrubSupported(mimeType, extension),
    [mimeType, extension],
  );
  const cleanFileName = useMemo(() => buildCleanFileName(fileName), [fileName]);

  const enabledIds = useMemo(
    () => segments.filter(s => s.enabled).map(s => s.id),
    [segments],
  );

  const handlePick = async () => {
    setStatusMessage(null);
    if (!onPickLocalFile) {
      setStatusMessage('Local picker not wired yet — using sample JPEG.');
      return;
    }
    const picked = await onPickLocalFile();
    if (!picked) return;
    setFileName(picked.name);
    setMimeType(picked.mimeType || 'application/octet-stream');
    setSizeBytes(picked.sizeBytes);
  };

  const toggleSegment = (id: string) => {
    setSegments(prev =>
      prev.map(item =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Source Picker Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Source Asset</Text>
          <View
            style={[
              styles.badge,
              scrubSupported ? styles.badgeSupported : styles.badgePassthrough,
            ]}
          >
            <Text style={styles.badgeText}>
              {scrubSupported ? 'JPEG EXIF strip' : 'Passthrough only'}
            </Text>
          </View>
        </View>

        <Text style={styles.fileName}>{fileName}</Text>
        <Text style={styles.meta}>
          {category} • {mimeType || 'unknown'} • {(sizeBytes / 1024).toFixed(1)}{' '}
          KB
        </Text>

        <Pressable
          onPress={() => {
            void handlePick();
          }}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Pick Local File</Text>
        </Pressable>
      </View>

      {/* Metadata Checklist */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Metadata Segments to Strip</Text>
        {segments.map(seg => (
          <View key={seg.id} style={styles.segmentRow}>
            <View style={styles.segmentCopy}>
              <Text style={styles.segmentLabel}>{seg.label}</Text>
              <Text style={styles.segmentDetail}>{seg.detail}</Text>
            </View>
            <Switch
              value={seg.enabled}
              disabled={!scrubSupported}
              onValueChange={() => toggleSegment(seg.id)}
            />
          </View>
        ))}
      </View>

      {/* Output Summary & Actions */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Clean Output</Text>
        <Text style={styles.cleanName}>{cleanFileName}</Text>

        {statusMessage ? (
          <Text style={styles.status}>{statusMessage}</Text>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              onSaveClean?.(cleanFileName, enabledIds);
              setStatusMessage(`Queued ${cleanFileName} for session export.`);
            }}
            style={styles.actionBtn}
          >
            <Text style={styles.actionText}>Save Clean</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onCopyBase64?.(cleanFileName);
              setStatusMessage('Copied clean asset Base64.');
            }}
            style={styles.actionBtn}
          >
            <Text style={styles.actionText}>Copy B64</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onShareClean?.(cleanFileName);
              setStatusMessage(`Ready to share ${cleanFileName}.`);
            }}
            style={styles.actionBtn}
          >
            <Text style={styles.actionText}>Share</Text>
          </Pressable>
        </View>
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
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeSupported: {
    backgroundColor: '#D7EDE0',
  },
  badgePassthrough: {
    backgroundColor: '#E5E1D8',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E1C18',
  },
  fileName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1C18',
  },
  meta: {
    fontSize: 13,
    color: '#5C574F',
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#1E1C18',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#F6F2E9',
    fontWeight: '700',
    fontSize: 15,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2DBD0',
  },
  segmentCopy: {
    flex: 1,
    paddingRight: 12,
  },
  segmentLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1C18',
  },
  segmentDetail: {
    fontSize: 12,
    color: '#5C574F',
  },
  cleanName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1C18',
  },
  status: {
    fontSize: 13,
    color: '#1E6F43',
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#F6F2E9',
    borderWidth: 1,
    borderColor: '#C8C2B6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1C18',
  },
});
