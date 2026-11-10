import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useWrite } from '@/components/database-provider';
import { RULE_VIOLATION_MESSAGES } from '@/components/rule-violation-message';
import { RuleViolation } from '@/db/errors';
import { discardWorkout, finishWorkout, type FinishResult } from '@/db/workouts';

/** Closes the Active Workout screen, back to whichever tab it was opened from. */
export function useCollapseActiveWorkout(): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/**
 * Finishing and discarding the Active Workout, on a tap. Finishing replaces the Active Workout
 * with its summary (🏆 new Personal Records, update the Routine, save as new Routine).
 * Finishing with nothing completed explains why and offers to discard instead; discarding
 * always asks for confirmation.
 */
export function useEndWorkout(workout: { id: string; name: string }): {
  finish: (onFinished?: (result: FinishResult) => void) => void;
  discard: () => void;
} {
  const write = useWrite();
  const router = useRouter();
  const collapse = useCollapseActiveWorkout();

  const discardNow = () => {
    collapse();
    write((db) => discardWorkout(db, workout.id));
  };

  const discard = () =>
    Alert.alert(`Discard ${workout.name}?`, 'Its Sets will be thrown away. This cannot be undone.', [
      { text: 'Keep logging', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: discardNow },
    ]);

  const finish = (onFinished?: (result: FinishResult) => void) => {
    let result: FinishResult;
    try {
      result = write((db) => finishWorkout(db, workout.id, new Date()));
    } catch (error) {
      if (!(error instanceof RuleViolation)) throw error;
      if (error.code === 'nothingLogged') {
        Alert.alert('Nothing logged yet', RULE_VIOLATION_MESSAGES.nothingLogged, [
          { text: 'Keep logging', style: 'cancel' },
          { text: 'Discard Workout', style: 'destructive', onPress: discardNow },
        ]);
      } else {
        Alert.alert("Can't do that", RULE_VIOLATION_MESSAGES[error.code]);
      }
      return;
    }
    router.replace({ pathname: '/workout-summary/[id]', params: { id: workout.id } });
    onFinished?.(result);
  };

  return { finish, discard };
}
