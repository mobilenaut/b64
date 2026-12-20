import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GITHUB_SPONSORS_URL } from '../constants/support';

interface DonateModalProps {
  visible: boolean;
  onClose: () => void;
}

export function DonateModal({ visible, onClose }: DonateModalProps) {
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const handleDonate = async () => {
    setStatusNote(null);
    try {
      const supported = await Linking.canOpenURL(GITHUB_SPONSORS_URL);
      if (!supported) {
        setStatusNote(
          `Open ${GITHUB_SPONSORS_URL} in your browser to sponsor.`,
        );
        return;
      }
      await Linking.openURL(GITHUB_SPONSORS_URL);
      onClose();
    } catch {
      setStatusNote(`Open ${GITHUB_SPONSORS_URL} in your browser to sponsor.`);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title}>Support b64</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close support popup"
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <Text style={styles.body}>
            b64 is open-source, offline-first, and free of ads or trackers. Your
            contribution helps fund ongoing development and keeps it free.
          </Text>

          {statusNote ? <Text style={styles.note}>{statusNote}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={[styles.btn, styles.laterBtn]}
            >
              <Text style={styles.laterText}>Maybe later</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleDonate();
              }}
              accessibilityRole="button"
              style={[styles.btn, styles.donateBtn]}
            >
              <Text style={styles.donateText}>Donate ↗</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 28, 24, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#F6F2E9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6D0C4',
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E1C18',
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    color: '#1E1C18',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: '#1E1C18',
  },
  note: {
    fontSize: 13,
    color: '#5C574F',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  laterBtn: {
    backgroundColor: '#E5E1D8',
    borderWidth: 1,
    borderColor: '#C8C2B6',
  },
  laterText: {
    color: '#1E1C18',
    fontWeight: '600',
    fontSize: 15,
  },
  donateBtn: {
    backgroundColor: '#1E6F43',
  },
  donateText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
