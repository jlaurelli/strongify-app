import { router, Stack } from 'expo-router';

import { ExerciseForm } from '@/components/exercise-form';
import { Screen } from '@/components/screen';
import { createExercise } from '@/db/exercises';
import { useAction } from '@/hooks/use-action';

export default function NewExerciseScreen() {
  const write = useAction();
  return (
    <Screen testID="new-exercise-screen">
      <Stack.Screen options={{ title: 'New Exercise' }} />
      <ExerciseForm
        initial={{ name: '', kind: 'weightReps', restSeconds: null }}
        onSave={(values) => {
          if (write((db) => createExercise(db, values)) !== undefined) router.back();
        }}
      />
    </Screen>
  );
}
