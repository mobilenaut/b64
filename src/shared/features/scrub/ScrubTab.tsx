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
  id: 'exif' | 'xmp' | 'iptc' | 'comments' | 'appOther';
  label: string;
  detail: string;
  enabled: boolean;
}

export interface ScrubQueueFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

const DEFAULT_SEGMENTS: MetadataSegmentOption[] = [
  {
    id: 'exif',
    label: 'EXIF / GPS',
    detail: 'Camera details, serials & coordinates (JPEG APP1 / PNG eXIf)',
    enabled: true,
  },
  {
    id: 'xmp',
    label: 'XMP Sidecar',
    detail: 'Edit history & creator profiles (APP1 XMP / PNG iTXt)',
    enabled: true,
  },
  {
    id: 'iptc',
    label: 'IPTC & PNG Text',
    detail: 'Author, copyright & tEXt/zTXt/tIME chunks',
    enabled: true,
  },
  {
    id: 'comments',
    label: 'File Comments',
    detail: 'JPEG COM (0xFE) comment markers',
    enabled: true,
  },
  {
    id: 'appOther',
    label: 'Vendor & ICC Markers',
    detail: 'JPEG APP2–APP15 & PNG iCCP/pHYs chunks',
    enabled: false,
  },
];

interface ScrubTabProps {
  queue?: ScrubQueueFile[];
  cleanSuffix?: string;
  stripEnabled?: boolean;
  onQueueChange?: (nextQueue: ScrubQueueFile[]) => void;
  onPickLocalFile?: () => Promise<ScrubQueueFile | null>;
  onPickLocalFiles?: () => Promise<ScrubQueueFile[]>;
  onSaveClean?: (fileName: string, enabledIds: string[]) => void;
  onSaveCleanBatch?: (files: ScrubQueueFile[], enabledIds: string[]) => void;
  onCopyBase64?: (
    file: ScrubQueueFile,
    enabledIds: string[],
  ) => Promise<boolean> | boolean;
  onShareClean?: (
    file: ScrubQueueFile,
    enabledIds: string[],
  ) => Promise<boolean> | boolean;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ScrubTab({
  queue: controlledQueue,
  cleanSuffix = '_clean',
  stripEnabled = true,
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
  const [statusIsError, setStatusIsError] = useState(false);

  const queue = controlledQueue ?? internalQueue;
  const updateQueue = (nextQueue: ScrubQueueFile[]) => {
    if (onQueueChange) {
      onQueueChange(nextQueue);
    } else {
      setInternalQueue(nextQueue);
    }
  };

  const setStatus = (message: string | null, isError = false) => {
    setStatusMessage(message);
    setStatusIsError(isError);
  };

  const enabledIds = useMemo(
    () => (stripEnabled ? segments.filter(s => s.enabled).map(s => s.id) : []),
    [segments, stripEnabled],
  );

  const enrichedQueue = useMemo(
    () =>
      queue.map(file => {
        const extension = getFileExtension(file.name);
        const category = detectFileCategory(file.name, file.mimeType);
        const scrubSupported = isMetadataScrubSupported(
          file.mimeType,
          extension,
        );
        const cleanFileName = buildCleanFileName(file.name, cleanSuffix);
        return {
          key: file.id,
          file,
          category,
          scrubSupported,
          cleanFileName,
        };
      }),
    [queue, cleanSuffix],
  );

  const totalBytes = useMemo(
    () => queue.reduce((sum, item) => sum + item.sizeBytes, 0),
    [queue],
  );

  const supportedCount = useMemo(
    () => enrichedQueue.filter(item => item.scrubSupported).length,
    [enrichedQueue],
  );

  const hasFiles = queue.length > 0;
  const hasSupported = supportedCount > 0;
  const primaryItem = enrichedQueue[0] ?? null;

  const handlePick = async () => {
    setStatus(null);
    if (onPickLocalFiles) {
      const picked = await onPickLocalFiles();
      if (picked.length === 0) {
        return;
      }
      updateQueue(picked);
      setStatus(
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
      setStatus(`Loaded ${picked.name}.`);
      return;
    }

    setStatus('Local file picker adapter is not configured.', true);
  };

  const handleRemoveById = (id: string) => {
    updateQueue(queue.filter(item => item.id !== id));
    setStatus(null);
  };

  const handleClearQueue = () => {
    updateQueue([]);
    setStatus('Cleared selected files.');
  };

  const toggleSegment = (id: MetadataSegmentOption['id']) => {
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
    setStatus(
      `Saved ${queue.length} clean ${
        queue.length === 1 ? 'file' : 'files'
      } to Session Files.`,
    );
  };

  const handleCopyPrimary = async () => {
    if (!primaryItem) return;
    if (!onCopyBase64) {
      setStatus('Clipboard adapter is not configured.', true);
      return;
    }
    const ok = await onCopyBase64(primaryItem.file, enabledIds);
    setStatus(
      ok
        ? `Copied Base64 for ${primaryItem.cleanFileName}.`
        : 'Unable to copy Base64 to clipboard.',
      !ok,
    );
  };

  const handleSharePrimary = async () => {
    if (!primaryItem) return;
    if (!onShareClean) {
      setStatus('Share adapter is not configured.', true);
      return;
    }
    const ok = await onShareClean(primaryItem.file, enabledIds);
    setStatus(
      ok
        ? `Shared ${primaryItem.cleanFileName}.`
        : 'File sharing is not supported on this browser/device.',
      !ok,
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
                hasSupported ? styles.badgeSupported : styles.badgePassthrough,
              ]}
            >
              <Text style={styles.badgeText}>
                {hasSupported
                  ? `${supportedCount} JPEG/PNG scrub`
                  : 'Passthrough only'}
              </Text>
            </View>
          ) : null}
        </View>

        {!hasFiles ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No files selected</Text>
            <Text style={styles.emptyCopy}>
              Pick one or more JPEG or PNG images to strip EXIF, GPS, XMP, IPTC,
              comments, and PNG metadata chunks locally.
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
              {enrichedQueue.map(item => (
                <View key={item.key} style={styles.queueRow}>
                  <View style={styles.queueCopy}>
                    <Text style={styles.queueName} numberOfLines={1}>
                      {item.file.name}
                    </Text>
                    <Text style={styles.queueMeta} numberOfLines={1}>
                      {item.category} • {formatSize(item.file.sizeBytes)} •{' '}
                      {item.scrubSupported ? 'Metadata strip' : 'Passthrough'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleRemoveById(item.file.id)}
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
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Metadata Segments to Strip</Text>
          {!stripEnabled ? (
            <Text style={styles.disabledNote}>Disabled in Settings</Text>
          ) : null}
        </View>
        {segments.map(seg => (
          <View key={seg.id} style={styles.segmentRow}>
            <View style={styles.segmentCopy}>
              <Text style={styles.segmentLabel}>{seg.label}</Text>
              <Text style={styles.segmentDetail}>{seg.detail}</Text>
            </View>
            <Switch
              value={stripEnabled && seg.enabled}
              disabled={!hasSupported || !stripEnabled}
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
          <Text
            style={[styles.status, statusIsError && styles.statusError]}
            accessibilityLiveRegion="polite"
          >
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
              void handleCopyPrimary();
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
              void handleSharePrimary();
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
  disabledNote: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8C2D2D',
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
  statusError: {
    color: '#A62626',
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
