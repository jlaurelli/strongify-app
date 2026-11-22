import { customisedStateProblem, type CustomisedFlags } from '@/domain/customised';

export type RuleViolationCode =
  | 'notFound'
  | 'exerciseNameEmpty'
  | 'exerciseNameTaken'
  | 'exerciseKindLocked'
  | 'routineNameEmpty'
  | 'activeWorkoutExists'
  | 'workoutNameEmpty'
  | 'workoutNotActive'
  | 'invalidWorkoutTimes'
  | 'setIncomplete'
  | 'nothingLogged'
  | 'invalidBackup'
  | 'invalidCustomisedState';

/** An operation was refused because it would break a rule of the domain. */
export class RuleViolation extends Error {
  constructor(
    readonly code: RuleViolationCode,
    message: string,
  ) {
    super(message);
    this.name = 'RuleViolation';
  }
}

/**
 * Throws a RuleViolation unless an Exercise or Routine, as a write would leave it, has flags
 * that make sense together (see `customisedStateProblem`).
 */
export function assertValidCustomisedState(what: 'Exercise' | 'Routine', result: CustomisedFlags & { name: string }): void {
  const problem = customisedStateProblem(result);
  if (problem) throw new RuleViolation('invalidCustomisedState', `${what} "${result.name}" ${problem}`);
}

export function notFound(what: string, id: string): RuleViolation {
  return new RuleViolation('notFound', `${what} not found: ${id}`);
}
