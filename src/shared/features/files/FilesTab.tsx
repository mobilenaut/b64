import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface SessionOutputItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
  base64Preview: string;
  base64Payload?: string;
  createdAt: string;
}

interface FilesTabProps {
  items: SessionOutputItem[];
  onExportItem?: (item: SessionOutputItem) => Promise<boolean> | boolean;
  onOpenItem?: (item: SessionOutputItem) => void;
  onCopyBase64?: (item: SessionOutputItem) => void;
  onShareItem?: (item: SessionOutputItem) => void;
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
  onOpenItem,
  onCopyBase64,
  onShareItem,
  onRemoveItem,
  onClearAll,
}: FilesTabProps): React.ReactElement {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Session Files</Text>
            <Text style={styles.subtitle}>
              In-memory / temp only • {items.length}{' '}
              {items.length === 1 ? 'item' : 'items'}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              onClearAll();
              setStatusMessage('Cleared session output list.');
            }}
            disabled={items.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Clear all session files"
            accessibilityState={{ disabled: items.length === 0 }}
            style={[styles.clearBtn, items.length === 0 && styles.disabledBtn]}
          >
            <Text style={styles.clearBtnText}>Clear All</Text>
          </Pressable>
        </View>

        {statusMessage ? (
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {statusMessage}
          </Text>
        ) : null}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No session outputs yet</Text>
          <Text style={styles.emptyCopy}>
            Scrubbed JPEGs and encoded payloads you save will appear here until
            you close or clear the session.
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
              </Text>
            </View>

            <Text style={styles.meta}>
              {item.mimeType || 'application/octet-stream'} • {item.createdAt}
            </Text>

            <Text style={styles.preview} numberOfLines={2}>
              {item.base64Preview ||
                item.base64Payload ||
                'No preview available'}
            </Text>

            <View style={styles.actionRow}>
              <Pressable
                onPress={async () => {
                  const ok = await onExportItem?.(item);
                  setStatusMessage(
                    ok
                      ? `Exported ${item.fileName}.`
                      : `Export adapter not configured for ${item.fileName}.`,
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`Export ${item.fileName}`}
                style={styles.primaryActionBtn}
              >
                <Text style={styles.primaryActionText}>Export</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onOpenItem?.(item);
                  setStatusMessage(`Opened ${item.fileName}.`);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.fileName}`}
                style={styles.actionBtn}
              >
                <Text style={styles.actionText}>Open</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onCopyBase64?.(item);
                  setStatusMessage(`Copied Base64 for ${item.fileName}.`);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Copy Base64 for ${item.fileName}`}
                style={styles.actionBtn}
              >
                <Text style={styles.actionText}>Copy B64</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onShareItem?.(item);
                  setStatusMessage(`Shared ${item.fileName}.`);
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
                  setStatusMessage(`Removed ${item.fileName}.`);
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
  clearBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#1E1C18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: '#F6F2E9',
    fontSize: 13,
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
    gap: 8,
    marginTop: 2,
  },
  primaryActionBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F6F2E9',
    borderWidth: 1,
    borderColor: '#C8C2B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1C18',
  },
  removeBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#E5E1D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8C2D2D',
  },
});
