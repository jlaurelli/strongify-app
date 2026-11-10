import { useState, type ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { updateWorkout } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';

import { Sheet, SheetTextField } from './sheet';

/**
 * Wraps a Workout's title (its `children`): tapping it opens a panel to rename the Workout and
 * write its notes, saved when the panel closes. An empty name is refused and the panel stays open.
 * Works on any Workout, active or finished.
 */
export function WorkoutDetailsButton({
  workout,
  style,
  children,
}: {
  workout: { id: string; name: string; notes: string | null };
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const act = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');

  const openPanel = () => {
    setName(workout.name);
    setNotes(workout.notes ?? '');
    setOpen(true);
  };

  const saveAndClose = () => {
    const saved = act((db) => {
      updateWorkout(db, workout.id, { name, notes: notes.trim() === '' ? null : notes });
      return true;
    });
    if (saved) setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Rename ${workout.name} or add notes`}
        style={style}
        onPress={openPanel}>
        {children}
      </Pressable>
      <Sheet visible={open} title="Workout" closeLabel="Done" onClose={saveAndClose}>
        <SheetTextField label="Workout name" value={name} onChangeText={setName} />
        <SheetTextField
          label="Workout notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="How the Workout went…"
          multiline
        />
      </Sheet>
    </>
  );
}
