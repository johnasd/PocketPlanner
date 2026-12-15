import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Colors, useColors } from '../theme';
import { CheckinMode, Settings, ThemeMode } from '../types';
import TimeStepper from './TimeStepper';

interface Props {
  visible: boolean;
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}

const THEMES: { mode: ThemeMode; label: string }[] = [
  { mode: 'light', label: '☀️ Light' },
  { mode: 'dark', label: '🌙 Dark' },
  { mode: 'system', label: '📱 Phone' },
];

const OPTIONS: { mode: CheckinMode; title: string; desc: string }[] = [
  {
    mode: 'evening',
    title: 'Once in the evening (recommended)',
    desc: 'One nudge a day to check off everything at once. Least interruptions.',
  },
  {
    mode: 'each',
    title: 'After each activity',
    desc: 'A notification when each one ends, with On time / Late / Skipped buttons you can tap without opening the app.',
  },
  {
    mode: 'off',
    title: 'Never ask',
    desc: "I'll review my days in the app myself.",
  },
];

export default function SettingsModal({ visible, settings, onChange, onClose }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>Appearance</Text>
            <View style={styles.themeRow}>
              {THEMES.map((t) => {
                const on = settings.theme === t.mode;
                return (
                  <Pressable
                    key={t.mode}
                    style={[styles.themeBtn, on && styles.themeBtnOn]}
                    onPress={() => onChange({ ...settings, theme: t.mode })}
                  >
                    <Text style={[styles.themeText, on && { color: colors.onAccent }]}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>"Phone" follows your phone's light or dark setting.</Text>

            <Text style={[styles.title, { marginTop: 24 }]}>How should I check in?</Text>
            <Text style={styles.sub}>
              When an activity is over, did you do it on time, late, or skip it? Pick how you want to be asked.
            </Text>

            {OPTIONS.map((o) => {
              const on = settings.checkinMode === o.mode;
              return (
                <Pressable
                  key={o.mode}
                  style={[styles.option, on && styles.optionOn]}
                  onPress={() => onChange({ ...settings, checkinMode: o.mode })}
                >
                  <View style={[styles.radio, on && styles.radioOn]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optTitle}>{o.title}</Text>
                    <Text style={styles.optDesc}>{o.desc}</Text>
                  </View>
                </Pressable>
              );
            })}

            {settings.checkinMode === 'evening' && (
              <TimeStepper
                label="At"
                value={settings.reviewMin}
                onChange={(v) => onChange({ ...settings, reviewMin: v })}
              />
            )}

            <Pressable style={styles.done} onPress={onClose}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      paddingBottom: 36,
      maxHeight: '90%',
    },
    title: { color: colors.text, fontSize: 22, fontWeight: '800' },
    sub: { color: colors.muted, marginTop: 6, marginBottom: 16 },
    hint: { color: colors.muted, marginTop: 8, fontSize: 13 },
    themeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    themeBtn: {
      flex: 1,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    themeBtnOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    themeText: { color: colors.text, fontWeight: '700' },
    option: {
      flexDirection: 'row',
      gap: 12,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginBottom: 10,
    },
    optionOn: { borderColor: colors.accent },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, marginTop: 2 },
    radioOn: { borderColor: colors.accent, backgroundColor: colors.accent },
    optTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
    optDesc: { color: colors.muted, marginTop: 2, fontSize: 13 },
    done: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
    doneText: { color: colors.onAccent, fontWeight: '800' },
  });
