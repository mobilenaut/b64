import React from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

export interface B64SettingsState {
  cleanSuffix: string;
  stripJpegAppSegments: boolean;
  trimWhitespaceDefault: boolean;
  wrapBase64Lines: boolean;
  sessionOnlyStorage: boolean;
}

interface SettingsPanelProps {
  value: B64SettingsState;
  onChange: (next: B64SettingsState) => void;
}

export function SettingsPanel({ value, onChange }: SettingsPanelProps) {
  const update = <K extends keyof B64SettingsState>(
    key: K,
    nextVal: B64SettingsState[K],
  ) => {
    onChange({ ...value, [key]: nextVal });
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>Output Filename Suffix</Text>
        <Text style={styles.hint}>
          Appended before the extension when saving scrubbed files.
        </Text>
        <TextInput
          value={value.cleanSuffix}
          onChangeText={text => update('cleanSuffix', text)}
          placeholder="_clean"
          placeholderTextColor="#7A746B"
          style={styles.input}
        />
      </View>

      {(
        [
          [
            'stripJpegAppSegments',
            'Strip JPEG APP1–APP15 Metadata',
            'Remove EXIF, GPS, XMP, IPTC, and vendor segments on JPEG inputs.',
          ],
          [
            'trimWhitespaceDefault',
            'Trim Whitespace by Default',
            'Ignore spaces and line breaks when decoding Base64 payloads.',
          ],
          [
            'wrapBase64Lines',
            'Wrap Base64 Output Lines',
            'Format encoded output in fixed-width lines for readability.',
          ],
          [
            'sessionOnlyStorage',
            'Session-Only Storage',
            'Keep generated outputs in RAM/temp and clear them on reset.',
          ],
        ] as const
      ).map(([key, title, hint]) => (
        <View key={key} style={styles.toggleCard}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>{title}</Text>
            <Text style={styles.hint}>{hint}</Text>
          </View>
          <Switch
            value={value[key]}
            onValueChange={next => update(key, next)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  card: {
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 16,
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1C18',
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    color: '#5C574F',
  },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C8C2B6',
    backgroundColor: '#F6F2E9',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#1E1C18',
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#EFE9DC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8D1C4',
    padding: 16,
  },
  toggleCopy: {
    flex: 1,
    gap: 3,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1C18',
  },
});
