import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface SessionOutputItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  bytesSaved?: number;
  bytes: Uint8Array;
  base64Preview: string;
  createdAt: string;
}

interface FilesTabProps {
  items: SessionOutputItem[];
  onExportItem?: (item: SessionOutputItem) => Promise<boolean> | boolean;
  onExportAll?: (items: SessionOutputItem[]) => Promise<number> | number;
  onOpenItem?: (item: SessionOutputItem) => void;
  onCopyBase64?: (item: SessionOutputItem) => Promise<boolean> | boolean;
  onShareItem?: (item: SessionOutputItem) => Promise<boolean> | boolean;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

function formatSizeKb(sizeBytes: number): string {
  const safeBytes = Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : 0;
  return `${(safeBytes / 1024).toFixed(1)} KB`;
}

export function FilesTab({
  items,
  onExportItem,
  onExportAll,
  onOpenItem,
  onCopyBase64,
  onShareItem,
  onRemoveItem,
  onClearAll,
}: FilesTabProps): React.ReactElement {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);

  const setStatus = (msg: string, isError = false) => {
    setStatusMessage(msg);
    setStatusIsError(isError);
  };

  const handleExportAll = async () => {
    if (items.length === 0 || exportingAll) {
      return;
    }

    setExportingAll(true);
    try {
      if (onExportAll) {
        const exportedCount = await onExportAll(items);
        setStatus(
          exportedCount > 0
            ? `Exported ${exportedCount} of ${items.length} files.`
            : 'Export adapter not configured for session files.',
          exportedCount === 0,
        );
        return;
      }

      if (!onExportItem) {
        setStatus('Export adapter not configured for session files.', true);
        return;
      }

      let exportedCount = 0;
      for (const item of items) {
        const ok = await onExportItem(item);
        if (ok) {
          exportedCount += 1;
        }
      }
      setStatus(
        exportedCount > 0
          ? `Exported ${exportedCount} of ${items.length} files.`
          : 'Export adapter not configured for session files.',
        exportedCount === 0,
      );
    } finally {
      setExportingAll(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Session Files</Text>
            <Text style={styles.subtitle}>
              In-memory only • {items.length}{' '}
              {items.length === 1 ? 'item' : 'items'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                void handleExportAll();
              }}
              disabled={items.length === 0 || exportingAll}
              accessibilityRole="button"
              accessibilityLabel="Export all session files"
              accessibilityState={{
                disabled: items.length === 0 || exportingAll,
              }}
              style={[
                styles.exportAllBtn,
                (items.length === 0 || exportingAll) && styles.disabledBtn,
              ]}
            >
              <Text style={styles.exportAllText}>
                {exportingAll ? 'Exporting…' : 'Export All'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClearAll();
                setStatus('Cleared session output list.');
              }}
              disabled={items.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Clear all session files"
              accessibilityState={{ disabled: items.length === 0 }}
              style={[
                styles.clearBtn,
                items.length === 0 && styles.disabledBtn,
              ]}
            >
              <Text style={styles.clearBtnText}>Clear All</Text>
            </Pressable>
          </View>
        </View>

        {statusMessage ? (
          <Text
            style={[styles.status, statusIsError && styles.statusError]}
            accessibilityLiveRegion="polite"
          >
            {statusMessage}
          </Text>
        ) : null}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No session outputs yet</Text>
          <Text style={styles.emptyCopy}>
            Scrubbed JPEG/PNG files and decoded binary payloads will appear here
            until you clear or close the session.
          </Text>
        </View>
      ) : (
        items.map(item => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.fileName} numberOfLines={1}>
                {item.fileName}
              </Text>
              <Text style={styles.sizeText}>
                {formatSizeKb(item.sizeBytes)}
                {item.bytesSaved && item.bytesSaved > 0
                  ? ` (-${formatSizeKb(item.bytesSaved)})`
                  : ''}
              </Text>
            </View>

            <Text style={styles.meta}>
              {item.mimeType || 'application/octet-stream'} • {item.createdAt}
            </Text>

            <Text style={styles.preview} numberOfLines={2}>
              {item.base64Preview || 'No preview available'}
            </Text>

            <View style={styles.actionRow}>
              <Pressable
                onPress={async () => {
                  const ok = await onExportItem?.(item);
                  setStatus(
                    ok
                      ? `Exported ${item.fileName}.`
                      : `Export adapter not configured for ${item.fileName}.`,
                    !ok,
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`Export ${item.fileName}`}
                style={styles.primaryActionBtn}
              >
                <Text style={styles.primaryActionText}>Export</Text>
              </Pressable>

              {onOpenItem ? (
                <Pressable
                  onPress={() => {
                    onOpenItem(item);
                    setStatus(`Opened ${item.fileName}.`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.fileName}`}
                  style={styles.actionBtn}
                >
                  <Text style={styles.actionText}>Open</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={async () => {
                  if (!onCopyBase64) {
                    setStatus('Clipboard adapter is not configured.', true);
                    return;
                  }
                  const ok = await onCopyBase64(item);
                  setStatus(
                    ok
                      ? `Copied Base64 for ${item.fileName}.`
                      : `Unable to copy Base64 for ${item.fileName}.`,
                    !ok,
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`Copy Base64 for ${item.fileName}`}
                style={styles.actionBtn}
              >
                <Text style={styles.actionText}>Copy B64</Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  if (!onShareItem) {
                    setStatus('Share adapter is not configured.', true);
                    return;
                  }
                  const ok = await onShareItem(item);
                  setStatus(
                    ok
                      ? `Shared ${item.fileName}.`
                      : 'File sharing is not supported on this browser/device.',
                    !ok,
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`Share ${item.fileName}`}
                style={styles.actionBtn}
              >
                <Text style={styles.actionText}>Share</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onRemoveItem(item.id);
                  setStatus(`Removed ${item.fileName}.`);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.fileName}`}
                style={styles.removeBtn}
              >
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
  },
  headerCard: {
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 16,
    gap: 8,
  },
  headerCopy: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1C18',
  },
  subtitle: {
    fontSize: 12,
    color: '#5C574F',
    marginTop: 2,
  },
  exportAllBtn: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportAllText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  clearBtn: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#1E1C18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: '#F6F2E9',
    fontSize: 12,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  status: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E6F43',
  },
  statusError: {
    color: '#A62626',
  },
  emptyCard: {
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1C18',
  },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5C574F',
    textAlign: 'center',
  },
  itemCard: {
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 14,
    gap: 8,
  },
  fileName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1C18',
  },
  sizeText: {
    fontSize: 12,
    color: '#5C574F',
  },
  meta: {
    fontSize: 12,
    color: '#5C574F',
  },
  preview: {
    fontSize: 12,
    color: '#1E1C18',
    backgroundColor: '#F6F2E9',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#DFD8CA',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  primaryActionBtn: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionBtn: {
    minHeight: 38,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: '#F6F2E9',
    borderWidth: 1,
    borderColor: '#C8C2B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E1C18',
  },
  removeBtn: {
    minHeight: 38,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: '#E5E1D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C2D2D',
  },
});
