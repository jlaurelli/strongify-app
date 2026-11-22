import type { RuleViolationCode } from '@/db/errors';

/** What the lifter sees when a write is refused, keyed by the rule it would break. */
export const RULE_VIOLATION_MESSAGES: Record<RuleViolationCode, string> = {
  notFound: 'That item no longer exists.',
  exerciseNameEmpty: 'Give the Exercise a name.',
  exerciseNameTaken: 'Another Exercise already has that name.',
  exerciseKindLocked: "This Exercise is used in a Routine or Workout, so its Exercise Kind can't change.",
  routineNameEmpty: 'Give the Routine a name.',
  activeWorkoutExists: 'A Workout is already in progress. Finish or discard it first.',
  workoutNameEmpty: 'Give the Workout a name.',
  workoutNotActive: 'This Workout has already ended.',
  invalidWorkoutTimes: 'A Workout must end after it starts.',
  setIncomplete: 'Fill in this Set before completing it.',
  nothingLogged: 'Complete at least one Set before finishing, or discard the Workout.',
  invalidBackup: "This file isn't a Strongify backup, or it was changed and is no longer valid. Nothing was changed.",
  invalidCustomisedState: 'This would leave the Exercise or Routine in a state the app does not allow. Nothing was changed.',
};
