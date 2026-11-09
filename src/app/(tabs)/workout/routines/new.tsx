import { router, Stack } from 'expo-router';

import { RoutineEditor } from '@/components/routine-editor';
import { createRoutine } from '@/db/routines';
import { useAction } from '@/hooks/use-action';

export default function NewRoutineScreen() {
  const write = useAction();
  return (
    <>
      <Stack.Screen options={{ title: 'New Routine' }} />
      <RoutineEditor
        initial={{ name: '', exercises: [] }}
        onSave={(content) => {
          if (write((db) => createRoutine(db, content))) router.back();
        }}
      />
    </>
  );
}
