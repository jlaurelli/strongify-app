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
  | 'invalidBackup';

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

export function notFound(what: string, id: string): RuleViolation {
  return new RuleViolation('notFound', `${what} not found: ${id}`);
}
