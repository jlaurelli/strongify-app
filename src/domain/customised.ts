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
 * Whether the flags make sense together: a custom Exercise or Routine is never Customised, and
 * an Archived built-in is always Customised (so an app update can never bring it back).
 */
export function isValidCustomisedState(exerciseOrRoutine: CustomisedFlags): boolean {
  if (!exerciseOrRoutine.builtIn) return !exerciseOrRoutine.customised;
  return !exerciseOrRoutine.archived || exerciseOrRoutine.customised;
}
