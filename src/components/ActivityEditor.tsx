import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISODate, formatShort } from '../dates';
import { summarizeTimes } from '../dayItems';
import { TEMPLATES, Template } from '../templates';
import { Colors, useColors } from '../theme';
import { endClockOf, wrapMinutes } from '../time';
import { Activity, ActivityDraft } from '../types';
import TimeStepper from './TimeStepper';

interface Props {
  visible: boolean;
  date: ISODate;
  /** The activity being edited, or null when adding a new one. */
  activity: Activity | null;
  defaultStartMin: number;
  onSave: (d: ActivityDraft) => void;
  onDelete: (id: number) => void;
  onClose: () => void;
}

export default function ActivityEditor({ visible, date, activity, defaultStartMin, onSave, onDelete, onClose }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('📌');
  const [startMin, setStartMin] = useState(540);
  // The end is just a clock time. If it is not later than the start, the activity ends the next day.
  const [endClock, setEndClock] = useState(600);
  const [notes, setNotes] = useState('');
  const [remind, setRemind] = useState(true);
  const [alarm, setAlarm] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (activity) {
      setTitle(activity.title);
      setIcon(activity.icon);
      setStartMin(activity.startMin);
      setEndClock(endClockOf(activity.endMin));
      setNotes(activity.notes);
      setRemind(activity.remind);
      setAlarm(activity.alarm);
    } else {
      setTitle('');
      setIcon('📌');
      setStartMin(defaultStartMin);
      setEndClock(wrapMinutes(defaultStartMin + 60));
      setNotes('');
      setRemind(true);
      setAlarm(false);
    }
  }, [visible, activity, defaultStartMin]);

  const applyTemplate = (t: Template) => {
    setTitle(t.title);
    setIcon(t.icon);
    setStartMin(t.startMin);
    setEndClock(wrapMinutes(t.startMin + t.durationMin));
    setRemind(t.remind);
    setAlarm(t.alarm);
  };

  // An activity being edited keeps its own date (it may have been opened from the next day's list).
  const eventDate = activity ? activity.date : date;
  const summary = summarizeTimes(eventDate, startMin, endClock);

  // Moving the start time moves the end time with it, so the duration is kept (even across midnight).
  const changeStart = (ns: number) => {
    const dur = startMin === endClock ? 60 : wrapMinutes(endClock - startMin);
    setStartMin(ns);
    setEndClock(wrapMinutes(ns + dur));
  };

  const timesValid = summary.valid;
  const canSave = title.trim().length > 0 && timesValid;

  const save = () => {
    if (!canSave) return;
    onSave({
      id: activity?.id,
      date: eventDate,
      title: title.trim(),
      icon: icon.trim() || '📌',
      startMin,
      endMin: summary.endMin,
      notes: notes.trim(),
      remind,
      alarm: remind && alarm,
    });
  };

  const confirmDelete = () => {
    if (!activity) return;
    Alert.alert('Delete activity?', `"${activity.title}" will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(activity.id) },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <View style={styles.topBar}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.heading}>{activity ? 'Edit activity' : 'New activity'}</Text>
          <Pressable onPress={save} disabled={!canSave} hitSlop={10}>
            <Text style={[styles.save, !canSave && { opacity: 0.35 }]}>Save</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {!activity && (
            <>
              <Text style={styles.label}>Quick pick</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                {TEMPLATES.map((t) => (
                  <Pressable key={t.key} style={styles.template} onPress={() => applyTemplate(t)}>
                    <Text style={styles.templateText}>
                      {t.icon} {t.title}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={styles.label}>What</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, styles.iconInput]}
              value={icon}
              onChangeText={setIcon}
              maxLength={4}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Lunch with Mia"
              placeholderTextColor={colors.muted}
            />
          </View>

          <Text style={styles.label}>When</Text>
          <Text style={styles.dateLine}>{formatShort(eventDate)}</Text>
          <TimeStepper label="From" value={startMin} onChange={changeStart} />
          <TimeStepper label="Until" value={endClock} onChange={setEndClock} />
          <Text style={[styles.hint, !timesValid && { color: colors.danger }]}>{summary.text}</Text>
          {summary.spillNote && <Text style={styles.spill}>🌙 {summary.spillNote}</Text>}

          <Text style={styles.label}>Reminders</Text>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Remind me when it starts</Text>
            </View>
            <Switch
              value={remind}
              onValueChange={setRemind}
              trackColor={{ true: colors.accent, false: colors.border }}
            />
          </View>
          {remind && (
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Alarm style</Text>
                <Text style={styles.hint}>Louder, and rings 5 times a minute apart until you tap it. Good for waking up.</Text>
              </View>
              <Switch
                value={alarm}
                onValueChange={setAlarm}
                trackColor={{ true: colors.accent, false: colors.border }}
              />
            </View>
          )}

          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Anything to remember, or how it went"
            placeholderTextColor={colors.muted}
          />

          {activity && (
            <Pressable style={styles.delete} onPress={confirmDelete}>
              <Text style={styles.deleteText}>Delete activity</Text>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  heading: { color: colors.text, fontSize: 17, fontWeight: '700' },
  cancel: { color: colors.muted, fontSize: 16 },
  save: { color: colors.accent, fontSize: 16, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 60 },
  label: { color: colors.muted, fontWeight: '700', marginTop: 20, marginBottom: 6, textTransform: 'uppercase', fontSize: 12 },
  template: {
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  templateText: { color: colors.text, fontWeight: '600' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
  },
  iconInput: { width: 56, textAlign: 'center', fontSize: 22 },
  hint: { color: colors.muted, marginTop: 10, fontSize: 13 },
  dateLine: { color: colors.text, fontWeight: '600', fontSize: 15 },
  spill: { color: colors.accent, marginTop: 6, fontSize: 13 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    gap: 12,
  },
  switchTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  delete: { marginTop: 32, alignItems: 'center', padding: 14 },
  deleteText: { color: colors.danger, fontWeight: '700', fontSize: 16 },
});
