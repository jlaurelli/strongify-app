import { useEffect } from 'react';

import { useRead } from '@/components/database-provider';
import { getActiveWorkout } from '@/db/workouts';
import { syncRestTimerNotification } from '@/io/rest-timer-notification';

export function RestTimerNotification() {
  const restEndsAt = useRead((db) => getActiveWorkout(db)?.restEndsAt ?? null)?.getTime() ?? null;
  useEffect(() => {
    syncRestTimerNotification(restEndsAt === null ? null : new Date(restEndsAt));
  }, [restEndsAt]);
  return null;
}
