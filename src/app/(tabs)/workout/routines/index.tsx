import { router, Stack } from 'expo-router';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { Screen } from '@/components/screen';
import { listRoutines } from '@/db/routines';

export default function RoutinesScreen() {
  const routines = useRead(listRoutines);
  return (
    <Screen testID="routines-screen">
      <Stack.Screen options={{ title: 'Routines' }} />
      <ActionButton label="New Routine" onPress={() => router.push('/workout/routines/new')} />
      {routines.map((routine) => (
        <ActionButton
          key={routine.id}
          label={routine.name}
          accessibilityLabel={`Edit ${routine.name}`}
          onPress={() => router.push({ pathname: '/workout/routines/[id]', params: { id: routine.id } })}
        />
      ))}
    </Screen>
  );
}
