import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Colors, useColors } from '../theme';
import {
  padMinute,
  parseHour12,
  parseMinute,
  shiftMinutes,
  syncHourText,
  syncMinuteText,
  typedHour,
  typedMinute,
} from '../time';

interface Props {
  label: string;
  /** Minutes after midnight, 0-1439 */
  value: number;
  onChange: (v: number) => void;
}

/** Type the hour and minute directly, or tap − / + (1 hour and 1 minute per tap). */
export default function TimeStepper({ label, value, onChange }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const h24 = Math.floor(value / 60);
  const m = value % 60;
  const h12 = h24 % 12 || 12;

  const [hText, setHText] = useState(String(h12));
  const [mText, setMText] = useState(padMinute(m));

  // When the time changes some other way (buttons, quick pick, moved start time),
  // refresh the boxes. What the user is typing is left alone while it still means the same time.
  useEffect(() => {
    setHText((t) => syncHourText(t, h12));
    setMText((t) => syncMinuteText(t, m));
  }, [value]);

  const onHourText = (t: string) => {
    const clean = t.replace(/\D/g, '').slice(0, 2);
    setHText(clean);
    const next = typedHour(clean, value);
    if (next !== null) onChange(next);
  };
  const onMinuteText = (t: string) => {
    const clean = t.replace(/\D/g, '').slice(0, 2);
    setMText(clean);
    const next = typedMinute(clean, value);
    if (next !== null) onChange(next);
  };

  const hourBad = parseHour12(hText) === null;
  const minuteBad = parseMinute(mText) === null;

  const btn = (text: string, onPress: () => void, hint: string) => (
    <Pressable style={styles.btn} onPress={onPress} hitSlop={6} accessibilityLabel={hint}>
      <Text style={styles.btnText}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.group}>
        {btn('−', () => onChange(shiftMinutes(value, -60)), `${label}: one hour earlier`)}
        <TextInput
          style={[styles.input, hourBad && styles.inputBad]}
          value={hText}
          onChangeText={onHourText}
          onBlur={() => setHText(String(h12))}
          keyboardType="number-pad"
          maxLength={2}
          selectTextOnFocus
          accessibilityLabel={`${label} hour`}
        />
        {btn('+', () => onChange(shiftMinutes(value, 60)), `${label}: one hour later`)}
      </View>

      <Text style={styles.colon}>:</Text>

      <View style={styles.group}>
        {btn('−', () => onChange(shiftMinutes(value, -1)), `${label}: one minute earlier`)}
        <TextInput
          style={[styles.input, minuteBad && styles.inputBad]}
          value={mText}
          onChangeText={onMinuteText}
          onBlur={() => setMText(padMinute(m))}
          keyboardType="number-pad"
          maxLength={2}
          selectTextOnFocus
          accessibilityLabel={`${label} minute`}
        />
        {btn('+', () => onChange(shiftMinutes(value, 1)), `${label}: one minute later`)}
      </View>

      <Pressable style={styles.ampm} onPress={() => onChange(shiftMinutes(value, 720))}>
        <Text style={styles.ampmText}>{h24 < 12 ? 'AM' : 'PM'}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
    label: { color: colors.muted, fontWeight: '600', width: 46 },
    group: { flexDirection: 'row', alignItems: 'center' },
    btn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnText: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: -2 },
    input: {
      width: 40,
      height: 36,
      marginHorizontal: 2,
      paddingVertical: 0,
      textAlign: 'center',
      color: colors.text,
      fontSize: 18,
      fontWeight: '700',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
    },
    inputBad: { borderColor: colors.danger, color: colors.danger },
    colon: { color: colors.muted, fontSize: 20, fontWeight: '700', marginHorizontal: 4 },
    ampm: {
      marginLeft: 8,
      borderWidth: 1.5,
      borderColor: colors.accent,
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    ampmText: { color: colors.accent, fontWeight: '700' },
  });
