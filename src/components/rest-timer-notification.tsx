import { useEffect } from 'react';

import { useRead } from '@/components/database-provider';
import { getActiveWorkout } from '@/db/workouts';
import { syncRestTimerNotification } from '@/io/rest-timer-notification';

/**
 * Keeps the phone's Rest Timer notification following the Active Workout's stored rest end
 * time. It syncs on launch, so a notification left over from before the app was killed is
 * brought in line, and again whenever the end time changes: a Set completed, ±15 s, Skip Rest,
 * or the Workout finished or discarded.
 */
export function RestTimerNotification() {
  const restEndsAt = useRead((db) => getActiveWorkout(db)?.restEndsAt ?? null)?.getTime() ?? null;
  useEffect(() => {
    syncRestTimerNotification(restEndsAt === null ? null : new Date(restEndsAt));
  }, [restEndsAt]);
  return null;
}
