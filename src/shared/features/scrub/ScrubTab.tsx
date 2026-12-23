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

export interface ScrubQueueFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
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
  queue?: ScrubQueueFile[];
  onQueueChange?: (nextQueue: ScrubQueueFile[]) => void;
  onPickLocalFile?: () => Promise<ScrubQueueFile | null>;
  onPickLocalFiles?: () => Promise<ScrubQueueFile[]>;
  onSaveClean?: (fileName: string, enabledIds: string[]) => void;
  onSaveCleanBatch?: (files: ScrubQueueFile[], enabledIds: string[]) => void;
  onCopyBase64?: (fileName: string) => void;
  onShareClean?: (fileName: string) => void;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ScrubTab({
  queue: controlledQueue,
  onQueueChange,
  onPickLocalFile,
  onPickLocalFiles,
  onSaveClean,
  onSaveCleanBatch,
  onCopyBase64,
  onShareClean,
}: ScrubTabProps): React.ReactElement {
  const [internalQueue, setInternalQueue] = useState<ScrubQueueFile[]>([]);
  const [segments, setSegments] =
    useState<MetadataSegmentOption[]>(DEFAULT_SEGMENTS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const queue = controlledQueue ?? internalQueue;
  const updateQueue = (nextQueue: ScrubQueueFile[]) => {
    if (onQueueChange) {
      onQueueChange(nextQueue);
    } else {
      setInternalQueue(nextQueue);
    }
  };

  const enabledIds = useMemo(
    () => segments.filter(s => s.enabled).map(s => s.id),
    [segments],
  );

  const enrichedQueue = useMemo(
    () =>
      queue.map((file, index) => {
        const extension = getFileExtension(file.name);
        const category = detectFileCategory(file.name, file.mimeType);
        const scrubSupported = isMetadataScrubSupported(
          file.mimeType,
          extension,
        );
        const cleanFileName = buildCleanFileName(file.name);
        return {
          key: `${file.name}_${file.sizeBytes}_${index}`,
          file,
          category,
          scrubSupported,
          cleanFileName,
        };
      }),
    [queue],
  );

  const totalBytes = useMemo(
    () => queue.reduce((sum, item) => sum + item.sizeBytes, 0),
    [queue],
  );

  const jpegCount = useMemo(
    () => enrichedQueue.filter(item => item.scrubSupported).length,
    [enrichedQueue],
  );

  const hasFiles = queue.length > 0;
  const hasJpeg = jpegCount > 0;
  const primaryItem = enrichedQueue[0] ?? null;

  const handlePick = async () => {
    setStatusMessage(null);
    if (onPickLocalFiles) {
      const picked = await onPickLocalFiles();
      if (picked.length === 0) {
        return;
      }
      updateQueue(picked);
      setStatusMessage(
        `Loaded ${picked.length} ${
          picked.length === 1 ? 'file' : 'files'
        } (${formatSize(picked.reduce((s, f) => s + f.sizeBytes, 0))}).`,
      );
      return;
    }

    if (onPickLocalFile) {
      const picked = await onPickLocalFile();
      if (!picked) {
        return;
      }
      updateQueue([picked]);
      setStatusMessage(`Loaded ${picked.name}.`);
      return;
    }

    setStatusMessage('Local file picker adapter is not configured.');
  };

  const handleRemoveAt = (index: number) => {
    updateQueue(queue.filter((_, idx) => idx !== index));
    setStatusMessage(null);
  };

  const handleClearQueue = () => {
    updateQueue([]);
    setStatusMessage('Cleared selected files.');
  };

  const toggleSegment = (id: string) => {
    setSegments(prev =>
      prev.map(item =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  };

  const handleSaveAll = () => {
    if (!hasFiles) {
      return;
    }
    if (onSaveCleanBatch) {
      onSaveCleanBatch(queue, enabledIds);
    } else if (onSaveClean && primaryItem) {
      for (const item of enrichedQueue) {
        onSaveClean(item.cleanFileName, enabledIds);
      }
    }
    setStatusMessage(
      `Queued ${queue.length} clean ${
        queue.length === 1 ? 'file' : 'files'
      } for session export.`,
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Source Picker & Queue Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Source Assets</Text>
          {hasFiles ? (
            <View
              style={[
                styles.badge,
                hasJpeg ? styles.badgeSupported : styles.badgePassthrough,
              ]}
            >
              <Text style={styles.badgeText}>
                {hasJpeg ? `${jpegCount} JPEG EXIF strip` : 'Passthrough only'}
              </Text>
            </View>
          ) : null}
        </View>

        {!hasFiles ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No files selected</Text>
            <Text style={styles.emptyCopy}>
              Pick one or more images to strip EXIF, XMP, IPTC, or vendor
              APP2–APP15 markers locally.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.rowBetween}>
              <Text style={styles.meta}>
                {queue.length} {queue.length === 1 ? 'file' : 'files'} •{' '}
                {formatSize(totalBytes)} total
              </Text>
              <Pressable
                onPress={handleClearQueue}
                accessibilityRole="button"
                accessibilityLabel="Clear selected files"
                style={styles.inlineClearBtn}
              >
                <Text style={styles.inlineClearText}>Clear</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.queueList}
              contentContainerStyle={styles.queueListContent}
              nestedScrollEnabled
            >
              {enrichedQueue.map((item, idx) => (
                <View key={item.key} style={styles.queueRow}>
                  <View style={styles.queueCopy}>
                    <Text style={styles.queueName} numberOfLines={1}>
                      {item.file.name}
                    </Text>
                    <Text style={styles.queueMeta} numberOfLines={1}>
                      {item.category} • {formatSize(item.file.sizeBytes)} •{' '}
                      {item.scrubSupported ? 'EXIF strip' : 'Passthrough'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleRemoveAt(idx)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.file.name}`}
                    style={styles.removeChip}
                  >
                    <Text style={styles.removeChipText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </>
        )}

        <Pressable
          onPress={() => {
            void handlePick();
          }}
          accessibilityRole="button"
          accessibilityLabel="Pick local files"
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>
            {hasFiles ? 'Replace Selection' : 'Pick Local Files'}
          </Text>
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
              disabled={!hasJpeg}
              onValueChange={() => toggleSegment(seg.id)}
            />
          </View>
        ))}
      </View>

      {/* Output Summary & Actions */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Clean Output</Text>
        <Text style={styles.cleanName}>
          {hasFiles
            ? queue.length === 1 && primaryItem
              ? primaryItem.cleanFileName
              : `${queue.length} clean files queued for export`
            : 'Select files above to preview output'}
        </Text>

        {statusMessage ? (
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {statusMessage}
          </Text>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            onPress={handleSaveAll}
            disabled={!hasFiles}
            accessibilityRole="button"
            accessibilityLabel="Scrub and save clean files"
            accessibilityState={{ disabled: !hasFiles }}
            style={[styles.primaryActionBtn, !hasFiles && styles.disabledBtn]}
          >
            <Text style={styles.primaryActionText}>
              {queue.length > 1
                ? `Scrub & Save All (${queue.length})`
                : 'Save Clean'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (!primaryItem) {
                return;
              }
              onCopyBase64?.(primaryItem.cleanFileName);
              setStatusMessage(
                `Copied Base64 for ${primaryItem.cleanFileName}.`,
              );
            }}
            disabled={!hasFiles}
            accessibilityRole="button"
            accessibilityLabel="Copy Base64"
            accessibilityState={{ disabled: !hasFiles }}
            style={[styles.actionBtn, !hasFiles && styles.disabledBtn]}
          >
            <Text style={styles.actionText}>Copy B64</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (!primaryItem) {
                return;
              }
              onShareClean?.(primaryItem.cleanFileName);
              setStatusMessage(`Ready to share ${primaryItem.cleanFileName}.`);
            }}
            disabled={!hasFiles}
            accessibilityRole="button"
            accessibilityLabel="Share clean file"
            accessibilityState={{ disabled: !hasFiles }}
            style={[styles.actionBtn, !hasFiles && styles.disabledBtn]}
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
  emptyBox: {
    backgroundColor: '#F6F2E9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFD8CA',
    padding: 14,
    gap: 4,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1C18',
  },
  emptyCopy: {
    fontSize: 12,
    lineHeight: 18,
    color: '#5C574F',
  },
  meta: {
    fontSize: 13,
    color: '#5C574F',
  },
  inlineClearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E5E1D8',
  },
  inlineClearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C2D2D',
  },
  queueList: {
    maxHeight: 220,
    overflow: 'hidden',
  },
  queueListContent: {
    gap: 8,
    paddingBottom: 2,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F6F2E9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFD8CA',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  queueCopy: {
    flex: 1,
  },
  queueName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1C18',
  },
  queueMeta: {
    fontSize: 12,
    color: '#5C574F',
    marginTop: 2,
  },
  removeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E5E1D8',
  },
  removeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C2D2D',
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
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  primaryActionBtn: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#F6F2E9',
    borderWidth: 1,
    borderColor: '#C8C2B6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1C18',
  },
  disabledBtn: {
    opacity: 0.45,
  },
});
