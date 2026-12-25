import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DonateModal } from '../shared/components/DonateModal';
import { NavDrawer } from '../shared/components/NavDrawer';
import type { MainTab, OverlayRoute } from '../shared/types/navigation';

interface AppShellProps {
  renderScrubTab: () => React.ReactNode;
  renderCodecTab: () => React.ReactNode;
  renderFilesTab: () => React.ReactNode;
  renderSettingsContent?: () => React.ReactNode;
}

const TAB_TITLES: Record<MainTab, string> = {
  scrub: 'Scrub Metadata',
  codec: 'Base64 Codec',
  files: 'Session Files',
};

const OVERLAY_TITLES: Record<Exclude<OverlayRoute, null | 'donate'>, string> = {
  settings: 'Settings',
  formats: 'Supported Formats',
  privacy: 'Privacy & Compliance',
  about: 'About b64',
};

export function AppShell({
  renderScrubTab,
  renderCodecTab,
  renderFilesTab,
  renderSettingsContent,
}: AppShellProps) {
  const [activeTab, setActiveTab] = useState<MainTab>('scrub');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayRoute>(null);

  const isDonateVisible = overlay === 'donate';
  const isSheetVisible = overlay !== null && overlay !== 'donate';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setDrawerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
          style={styles.menuBtn}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </Pressable>

        <Text style={styles.topTitle}>{TAB_TITLES[activeTab]}</Text>

        <Pressable
          onPress={() => setOverlay('donate')}
          accessibilityRole="button"
          style={styles.donateChip}
        >
          <Text style={styles.donateChipText}>Donate</Text>
        </Pressable>
      </View>

      {/* Active Tab Body (mounted panes preserve state across tab switches) */}
      <View style={styles.body}>
        <View
          style={[
            styles.tabPane,
            activeTab !== 'scrub' && styles.tabPaneHidden,
          ]}
          pointerEvents={activeTab === 'scrub' ? 'auto' : 'none'}
        >
          {renderScrubTab()}
        </View>

        <View
          style={[
            styles.tabPane,
            activeTab !== 'codec' && styles.tabPaneHidden,
          ]}
          pointerEvents={activeTab === 'codec' ? 'auto' : 'none'}
        >
          {renderCodecTab()}
        </View>

        <View
          style={[
            styles.tabPane,
            activeTab !== 'files' && styles.tabPaneHidden,
          ]}
          pointerEvents={activeTab === 'files' ? 'auto' : 'none'}
        >
          {renderFilesTab()}
        </View>
      </View>

      {/* Bottom Tab Bar (3 Tabs) */}
      <View style={styles.tabBar}>
        {(
          [
            ['scrub', 'Scrub'],
            ['codec', 'Codec'],
            ['files', 'Files'],
          ] as const
        ).map(([tab, label]) => {
          const selected = activeTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.tabBtn, selected && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Hamburger Drawer */}
      <NavDrawer
        visible={drawerOpen}
        activeTab={activeTab}
        onClose={() => setDrawerOpen(false)}
        onSelectTab={setActiveTab}
        onOpenOverlay={route => setOverlay(route)}
      />

      {/* Secondary Sheets (Settings, Formats, Privacy, About) */}
      <Modal
        visible={isSheetVisible}
        animationType="slide"
        onRequestClose={() => setOverlay(null)}
      >
        <SafeAreaView style={styles.sheetRoot} edges={['top', 'bottom']}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {isSheetVisible ? OVERLAY_TITLES[overlay] : ''}
            </Text>
            <Pressable
              onPress={() => setOverlay(null)}
              accessibilityRole="button"
              accessibilityLabel="Close sheet"
              style={styles.menuBtn}
            >
              <Text style={styles.menuIcon}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody}>
            {overlay === 'settings' &&
              (renderSettingsContent ? (
                renderSettingsContent()
              ) : (
                <Text style={styles.sheetText}>
                  Configure default suffix (_clean), JPEG/PNG metadata
                  stripping, Trim Whitespace, and Base64 line wrapping.
                </Text>
              ))}

            {overlay === 'formats' && (
              <Text style={styles.sheetText}>
                • Metadata Scrubbing (Core): JPEG (APP1 EXIF/GPS/XMP, APP13
                IPTC, COM comments, APP2–APP15) &amp; PNG (eXIf, tEXt, zTXt,
                iTXt, tIME)
                {'\n'}• Passthrough Only: WebP, HEIC, PDF, video, and other
                binary containers (explicitly badged)
                {'\n'}• Base64 Codec: UTF-8 text &amp; raw binary files
              </Text>
            )}

            {overlay === 'privacy' && (
              <Text style={styles.sheetText}>
                100% local-only execution. No analytics SDKs, no ads, no
                telemetry, and F-Droid–friendly FOSS dependencies.
              </Text>
            )}

            {overlay === 'about' && (
              <Text style={styles.sheetText}>
                b64 is an open-source, offline-first privacy utility for
                byte-level metadata removal and Base64 encoding/decoding.
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Donate Popup Modal */}
      <DonateModal visible={isDonateVisible} onClose={() => setOverlay(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F2E9',
  },
  topBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E1D8',
    backgroundColor: '#F6F2E9',
  },
  menuBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: {
    fontSize: 18,
    color: '#1E1C18',
    fontWeight: '700',
  },
  topTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1C18',
  },
  donateChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#1E6F43',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donateChipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  tabPaneHidden: {
    display: 'none',
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E5E1D8',
    backgroundColor: '#EFE9DC',
    padding: 6,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#1E1C18',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1C18',
  },
  tabTextActive: {
    color: '#F6F2E9',
  },
  sheetRoot: {
    flex: 1,
    backgroundColor: '#F6F2E9',
  },
  sheetHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E1D8',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1C18',
  },
  sheetBody: {
    padding: 20,
  },
  sheetText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#1E1C18',
  },
});
