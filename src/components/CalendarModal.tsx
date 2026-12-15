import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ISODate, fromISO, monthGrid, monthLabel } from '../dates';
import { Colors, useColors } from '../theme';

interface Props {
  visible: boolean;
  selected: ISODate;
  today: ISODate;
  onSelect: (d: ISODate) => void;
  onClose: () => void;
  /** Dates between from and to (inclusive) that have activities; shown as dots. */
  onLoadMarked: (from: ISODate, to: ISODate) => Promise<ISODate[]>;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarModal({ visible, selected, today, onSelect, onClose, onLoadMarked }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [view, setView] = useState(() => {
    const d = fromISO(selected);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [marked, setMarked] = useState<Set<ISODate>>(new Set());

  // Jump to the selected date's month every time the calendar opens.
  useEffect(() => {
    if (!visible) return;
    const d = fromISO(selected);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  }, [visible, selected]);

  const cells = monthGrid(view.y, view.m);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const real = cells.filter((c): c is ISODate => c !== null);
    onLoadMarked(real[0], real[real.length - 1])
      .then((list) => {
        if (!cancelled) setMarked(new Set(list));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, view.y, view.m]);

  const shiftMonth = (delta: number) => {
    const total = view.y * 12 + view.m + delta;
    setView({ y: Math.floor(total / 12), m: total % 12 });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <Pressable onPress={() => shiftMonth(-1)} hitSlop={12}>
              <Text style={styles.arrow}>‹</Text>
            </Pressable>
            <Text style={styles.month}>{monthLabel(view.y, view.m)}</Text>
            <Pressable onPress={() => shiftMonth(1)} hitSlop={12}>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, i) => (
              <Text key={i} style={styles.weekday}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((c, i) => (
              <View key={i} style={styles.cellWrap}>
                {c !== null && (
                  <Pressable
                    style={[
                      styles.cell,
                      c === today && styles.cellToday,
                      c === selected && styles.cellSelected,
                    ]}
                    onPress={() => onSelect(c)}
                  >
                    <Text style={[styles.cellText, c === selected && { color: colors.onAccent }]}>
                      {Number(c.slice(8))}
                    </Text>
                    {marked.has(c) && (
                      <View style={[styles.dot, c === selected && { backgroundColor: colors.onAccent }]} />
                    )}
                  </Pressable>
                )}
              </View>
            ))}
          </View>

          <View style={styles.footer}>
            <Pressable onPress={() => onSelect(today)}>
              <Text style={styles.link}>Go to today</Text>
            </Pressable>
            <Pressable onPress={onClose}>
              <Text style={styles.muted}>Close</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  arrow: { color: colors.text, fontSize: 32, paddingHorizontal: 12, marginTop: -4 },
  month: { color: colors.text, fontSize: 18, fontWeight: '700' },
  weekRow: { flexDirection: 'row' },
  weekday: { width: '14.2857%', textAlign: 'center', color: colors.muted, fontWeight: '600', marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrap: { width: '14.2857%', aspectRatio: 1, padding: 2 },
  cell: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  cellToday: { borderWidth: 1.5, borderColor: colors.accent },
  cellSelected: { backgroundColor: colors.accent },
  cellText: { color: colors.text, fontWeight: '600' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent, marginTop: 2 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  link: { color: colors.accent, fontWeight: '700' },
  muted: { color: colors.muted, fontWeight: '600' },
});
