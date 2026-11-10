import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useRead } from '@/components/database-provider';
import { discardAndStartWorkout, getActiveWorkout, startWorkout } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';

/**
 * Starts the Active Workout, empty or from a Routine, and opens it. Only one Active Workout
 * exists: if one is in progress, the lifter chooses to resume it or discard it and start anew.
 */
export function useStartWorkout(): (routineId?: string) => void {
  const act = useAction();
  const router = useRouter();
  const active = useRead(getActiveWorkout);

  const start = (routineId?: string) => {
    const started = act((db) => startWorkout(db, { routineId, now: new Date() }), {
      activeWorkoutExists: () => offerResume(routineId),
    });
    if (started !== undefined) router.push('/active-workout');
  };

  const discardAndStart = (activeId: string, routineId?: string) => {
    const started = act((db) => discardAndStartWorkout(db, activeId, { routineId, now: new Date() }));
    if (started !== undefined) router.push('/active-workout');
  };

  const offerResume = (routineId?: string) => {
    if (!active) return;
    Alert.alert('A Workout is already in progress', `Resume ${active.name}, or discard it and start the new one?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Discard ${active.name}`, style: 'destructive', onPress: () => discardAndStart(active.id, routineId) },
      { text: 'Resume', onPress: () => router.push('/active-workout') },
    ]);
  };

  return start;
}
