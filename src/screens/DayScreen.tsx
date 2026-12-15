import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { describeItem, hasEnded, isHappeningNow, toDayItems } from '../dayItems';
import { ISODate, addDays, formatLong, relativeLabel } from '../dates';
import { Colors, useColors } from '../theme';
import { Activity, Outcome } from '../types';

interface Props {
  date: ISODate;
  today: ISODate;
  now: Date;
  /** Activities that start on `date`, plus ones from the day before that run past midnight. */
  activities: Activity[];
  onChangeDate: (d: ISODate) => void;
  onOpenCalendar: () => void;
  onOpenSettings: () => void;
  onAdd: () => void;
  onEdit: (a: Activity) => void;
  onToggleRemind: (a: Activity) => void;
  onOutcome: (a: Activity, o: Outcome | null) => void;
  onMarkAllOnTime: (ids: number[]) => void;
}

const OUTCOMES: { key: Outcome; label: string; emoji: string; tone: 'ok' | 'warn' | 'danger' }[] = [
  { key: 'on_time', label: 'On time', emoji: '✅', tone: 'ok' },
  { key: 'late', label: 'Late', emoji: '⏰', tone: 'warn' },
  { key: 'skipped', label: 'Skipped', emoji: '⏭️', tone: 'danger' },
];

export default function DayScreen(p: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { date, today, now, activities } = p;
  const isPast = date < today;
  const isFuture = date > today;
  const rel = relativeLabel(date, today);
  const modeLabel = isPast ? 'Diary' : isFuture ? 'Plan' : 'Today';

  const items = useMemo(() => toDayItems(date, activities), [date, activities]);
  const ended = items.filter((it) => hasEnded(it.activity, now));
  const unreviewed = ended.filter((it) => it.activity.outcome === null);
  const count = (o: Outcome) => items.filter((it) => it.activity.outcome === o).length;

  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topRow}>
          <View style={[styles.modeChip, { borderColor: isPast ? colors.warn : colors.accent }]}>
            <Text style={styles.modeText}>{modeLabel}</Text>
          </View>
          <Pressable onPress={p.onOpenSettings} hitSlop={10}>
            <Text style={styles.gear}>⚙️</Text>
          </Pressable>
        </View>

        <View style={styles.dateRow}>
          <Pressable onPress={() => p.onChangeDate(addDays(date, -1))} hitSlop={12}>
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Pressable style={{ flex: 1, alignItems: 'center' }} onPress={p.onOpenCalendar}>
            <Text style={styles.dateTitle}>{rel ?? formatLong(date).split(',')[0]} ▾</Text>
            <Text style={styles.dateSub}>{formatLong(date)}</Text>
          </Pressable>
          <Pressable onPress={() => p.onChangeDate(addDays(date, 1))} hitSlop={12}>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </View>

        {ended.length > 0 && (
          <Text style={styles.summary}>
            ✅ {count('on_time')} on time · ⏰ {count('late')} late · ⏭️ {count('skipped')} skipped
            {unreviewed.length > 0 ? ` · ${unreviewed.length} to review` : ''}
          </Text>
        )}

        {unreviewed.length > 1 && (
          <Pressable
            style={styles.bulk}
            onPress={() => p.onMarkAllOnTime(unreviewed.map((it) => it.activity.id))}
          >
            <Text style={styles.bulkText}>✅ Mark all {unreviewed.length} unreviewed as on time</Text>
          </Pressable>
        )}

        {items.length === 0 && (
          <Text style={styles.empty}>
            {isPast
              ? 'Nothing was logged for this day. You can still add what you did.'
              : 'Nothing planned yet. Tap + to add your first activity.'}
          </Text>
        )}

        {items.map((item) => {
          const a = item.activity;
          const done = hasEnded(a, now);
          const live = isHappeningNow(item, date, now);
          const { timeLine, tag } = describeItem(item);
          return (
            <Pressable
              key={a.id}
              style={[styles.card, live && styles.cardNow, done && a.outcome === 'skipped' && { opacity: 0.6 }]}
              onPress={() => p.onEdit(a)}
            >
              <View style={styles.cardTop}>
                <Text style={styles.icon}>{a.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {a.title}
                    {live ? '  · NOW' : ''}
                  </Text>
                  <Text style={styles.time}>{timeLine}</Text>
                  {tag ? <Text style={styles.tag}>🌙 {tag}</Text> : null}
                  {a.notes ? (
                    <Text style={styles.notes} numberOfLines={2}>
                      {a.notes}
                    </Text>
                  ) : null}
                </View>
                {!done && (
                  <Pressable onPress={() => p.onToggleRemind(a)} hitSlop={10}>
                    <Text style={[styles.bell, !a.remind && { opacity: 0.35 }]}>
                      {a.remind ? (a.alarm ? '⏰' : '🔔') : '🔕'}
                    </Text>
                  </Pressable>
                )}
              </View>

              {done && (
                <View style={styles.seg}>
                  {OUTCOMES.map((o) => {
                    const on = a.outcome === o.key;
                    return (
                      <Pressable
                        key={o.key}
                        style={[styles.segBtn, { borderColor: colors[o.tone] }, on && { backgroundColor: colors[o.tone] }]}
                        onPress={() => p.onOutcome(a, on ? null : o.key)}
                      >
                        <Text style={[styles.segText, on && { color: colors.onAccent }]}>
                          {o.emoji} {o.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Pressable>
          );
        })}
        <View style={{ height: 90 }} />
      </ScrollView>

      <Pressable style={styles.fab} onPress={p.onAdd}>
        <Text style={styles.fabText}>＋</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  fill: { flex: 1 },
  container: { padding: 20 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modeChip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  modeText: { color: colors.text, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
  gear: { fontSize: 22 },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 16 },
  arrow: { color: colors.text, fontSize: 40, paddingHorizontal: 10, marginTop: -6 },
  dateTitle: { color: colors.text, fontSize: 28, fontWeight: '800' },
  dateSub: { color: colors.muted, marginTop: 2 },
  summary: { color: colors.muted, textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  bulk: {
    borderWidth: 1.5,
    borderColor: colors.ok,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 14,
  },
  bulkText: { color: colors.ok, fontWeight: '700' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 20 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 10 },
  cardNow: { borderWidth: 1.5, borderColor: colors.accent },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  icon: { fontSize: 28, marginRight: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  time: { color: colors.muted, marginTop: 2 },
  tag: { color: colors.accent, marginTop: 4, fontSize: 12, fontWeight: '700' },
  notes: { color: colors.muted, marginTop: 4, fontStyle: 'italic' },
  bell: { fontSize: 22, paddingLeft: 10 },
  seg: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segBtn: { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  segText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: colors.onAccent, fontSize: 30, fontWeight: '700', marginTop: -2 },
});
