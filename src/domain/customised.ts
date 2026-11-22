/**
 * Whether an Exercise or Routine is built-in or custom, Customised, and Archived. App updates
 * change only built-ins that are not Customised.
 */
export type CustomisedFlags = { builtIn: boolean; customised: boolean; archived: boolean };

/** Whether this is a Customised built-in, which app updates never change. Only built-ins can be Customised. */
export function isCustomised(exerciseOrRoutine: Pick<CustomisedFlags, 'builtIn' | 'customised'>): boolean {
  return exerciseOrRoutine.builtIn && exerciseOrRoutine.customised;
}

/**
 * Whether an Exercise or Routine is Customised once the lifter edits or Archives it: a built-in
 * becomes Customised, and a custom one never is.
 */
export function customisedAfterLifterChange(exerciseOrRoutine: Pick<CustomisedFlags, 'builtIn'>): boolean {
  return exerciseOrRoutine.builtIn;
}

/**
 * What is wrong with the flags, or null when they make sense together: a custom Exercise or
 * Routine is never Customised, and an Archived built-in is always Customised (so an app update
 * can never bring it back).
 */
export function customisedStateProblem(exerciseOrRoutine: CustomisedFlags): string | null {
  if (!exerciseOrRoutine.builtIn) return exerciseOrRoutine.customised ? 'is custom but marked Customised' : null;
  return exerciseOrRoutine.archived && !exerciseOrRoutine.customised ? 'is an Archived built-in but not Customised' : null;
}
