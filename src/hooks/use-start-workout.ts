import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useRead, useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import { RuleViolation } from '@/db/errors';
import { discardWorkout, getActiveWorkout, startWorkout } from '@/db/workouts';

/**
 * Starts the Active Workout, empty or from a Routine, and opens it. Only one Active Workout
 * exists: if one is in progress, the lifter chooses to resume it or discard it and start anew.
 */
export function useStartWorkout(): (routineId?: string) => void {
  const write = useWrite();
  const router = useRouter();
  const active = useRead(getActiveWorkout);

  const start = (routineId?: string, discardFirst?: string) => {
    try {
      write((db) =>
        db.transaction((tx) => {
          if (discardFirst) discardWorkout(tx, discardFirst);
          startWorkout(tx, { routineId, now: new Date() });
        }),
      );
    } catch (error) {
      if (!(error instanceof RuleViolation)) throw error;
      if (error.code === 'activeWorkoutExists') return offerResume(routineId);
      Alert.alert("Can't do that", RULE_VIOLATION_MESSAGES[error.code]);
      return;
    }
    router.push('/active-workout');
  };

  const offerResume = (routineId?: string) => {
    if (!active) return;
    Alert.alert('A Workout is already in progress', `Resume ${active.name}, or discard it and start the new one?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Discard ${active.name}`, style: 'destructive', onPress: () => start(routineId, active.id) },
      { text: 'Resume', onPress: () => router.push('/active-workout') },
    ]);
  };

  return (routineId) => start(routineId);
}
