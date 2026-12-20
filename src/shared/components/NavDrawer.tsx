import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { MainTab, OverlayRoute } from '../types/navigation';

interface NavDrawerProps {
  visible: boolean;
  activeTab: MainTab;
  onClose: () => void;
  onSelectTab: (tab: MainTab) => void;
  onOpenOverlay: (route: Exclude<OverlayRoute, null>) => void;
}

export function NavDrawer({
  visible,
  activeTab,
  onClose,
  onSelectTab,
  onOpenOverlay,
}: NavDrawerProps) {
  const goTab = (tab: MainTab) => {
    onSelectTab(tab);
    onClose();
  };

  const goOverlay = (route: Exclude<OverlayRoute, null>) => {
    onClose();
    onOpenOverlay(route);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.drawer}>
          <View style={styles.header}>
            <Text style={styles.brand}>b64</Text>
            <Text style={styles.caption}>Local-only • Zero trackers</Text>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            <Text style={styles.sectionLabel}>Workspace</Text>
            {(
              [
                ['scrub', 'Scrub Metadata'],
                ['codec', 'Base64 Codec'],
                ['files', 'Session Files'],
              ] as const
            ).map(([tab, label]) => {
              const selected = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => goTab(tab)}
                  style={[styles.item, selected && styles.itemActive]}
                >
                  <Text
                    style={[styles.itemText, selected && styles.itemTextActive]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}

            <Text style={styles.sectionLabel}>Info & Controls</Text>
            {(
              [
                ['settings', 'Settings'],
                ['formats', 'Supported Formats'],
                ['privacy', 'Privacy & Compliance'],
                ['about', 'About b64'],
              ] as const
            ).map(([route, label]) => (
              <Pressable
                key={route}
                onPress={() => goOverlay(route)}
                style={styles.item}
              >
                <Text style={styles.itemText}>{label}</Text>
              </Pressable>
            ))}

            <View style={styles.divider} />

            <Pressable
              onPress={() => goOverlay('donate')}
              style={styles.donateItem}
            >
              <Text style={styles.donateText}>Donate ↗</Text>
            </Pressable>
          </ScrollView>
        </View>

        <Pressable
          style={styles.scrim}
          onPress={onClose}
          accessibilityLabel="Close menu"
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(30, 28, 24, 0.45)',
  },
  drawer: {
    width: 280,
    backgroundColor: '#F6F2E9',
    borderRightWidth: 1,
    borderRightColor: '#D6D0C4',
    paddingTop: 24,
  },
  scrim: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E1D8',
  },
  brand: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E1C18',
  },
  caption: {
    fontSize: 12,
    color: '#5C574F',
    marginTop: 2,
  },
  list: {
    padding: 12,
    gap: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: '#5C574F',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
  },
  item: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  itemActive: {
    backgroundColor: '#EFE9DC',
  },
  itemText: {
    fontSize: 15,
    color: '#1E1C18',
  },
  itemTextActive: {
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E1D8',
    marginVertical: 10,
  },
  donateItem: {
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  donateText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
