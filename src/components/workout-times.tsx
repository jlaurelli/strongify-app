import { useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { Sheet, SheetTextField } from '@/components/active-workout/sheet';
import { ThemedText } from '@/components/themed-text';
import { workoutTimeText } from '@/components/workout-date-text';
import { Spacing } from '@/constants/theme';
import { updateWorkout } from '@/db/workouts';
import { localDate, localTime, parseLocalDateTime } from '@/domain/local-date';
import { useAction } from '@/hooks/use-action';
import { useTheme } from '@/hooks/use-theme';

/** A Workout's date and times as the lifter types them: YYYY-MM-DD and 24-hour HH:MM. */
export type TimesDraft = { date: string; start: string; end: string };

export function timesDraft(startedAt: Date, finishedAt: Date): TimesDraft {
  return { date: localDate(startedAt), start: localTime(startedAt), end: localTime(finishedAt) };
}

/**
 * The moments a draft names, or null after telling the lifter how to write them. Whether the end
 * comes after the start is a rule the data access enforces, so it isn't checked here.
 */
export function readTimesDraft(draft: TimesDraft): { startedAt: Date; finishedAt: Date } | null {
  const startedAt = parseLocalDateTime(draft.date, draft.start);
  const finishedAt = parseLocalDateTime(draft.date, draft.end);
  if (startedAt && finishedAt) return { startedAt, finishedAt };
  Alert.alert(
    'Check the date and times',
    'Write the date as YYYY-MM-DD and times as HH:MM, such as 2026-03-05 and 18:30.',
  );
  return null;
}

/** Text boxes for a Workout's date, start time and end time. */
export function TimesFields({ draft, onChange }: { draft: TimesDraft; onChange: (draft: TimesDraft) => void }) {
  return (
    <>
      <SheetTextField label="Date" value={draft.date} placeholder="YYYY-MM-DD" onChangeText={(date) => onChange({ ...draft, date })} />
      <SheetTextField label="Start time" value={draft.start} placeholder="HH:MM" onChangeText={(start) => onChange({ ...draft, start })} />
      <SheetTextField label="End time" value={draft.end} placeholder="HH:MM" onChangeText={(end) => onChange({ ...draft, end })} />
    </>
  );
}

/**
 * A finished Workout's start and end times; tapping opens a panel to change its date and times,
 * saved when the panel closes. An end before the start is refused and the panel stays open.
 */
export function WorkoutTimesButton({ workout }: { workout: { id: string; startedAt: Date; finishedAt: Date } }) {
  const colors = useTheme();
  const act = useAction();
  const [draft, setDraft] = useState<TimesDraft | null>(null);

  const saveAndClose = () => {
    if (!draft) return;
    const times = readTimesDraft(draft);
    if (!times) return;
    const saved = act((db) => {
      updateWorkout(db, workout.id, times);
      return true;
    });
    if (saved) setDraft(null);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change date and times"
        style={[styles.button, { backgroundColor: colors.backgroundElement }]}
        onPress={() => setDraft(timesDraft(workout.startedAt, workout.finishedAt))}>
        <ThemedText type="small">
          {`${workoutTimeText(workout.startedAt)} – ${workoutTimeText(workout.finishedAt)}`}
        </ThemedText>
        <ThemedText type="small" style={{ color: colors.accent }}>
          Change
        </ThemedText>
      </Pressable>
      <Sheet visible={draft !== null} title="Date and times" closeLabel="Done" onClose={saveAndClose}>
        {draft && <TimesFields draft={draft} onChange={setDraft} />}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
});
