export type CustomisedFlags = { builtIn: boolean; customised: boolean; archived: boolean };

export function isCustomised(exerciseOrRoutine: Pick<CustomisedFlags, 'builtIn' | 'customised'>): boolean {
  return exerciseOrRoutine.builtIn && exerciseOrRoutine.customised;
}

export function customisedAfterLifterChange(exerciseOrRoutine: Pick<CustomisedFlags, 'builtIn'>): boolean {
  return exerciseOrRoutine.builtIn;
}

export function customisedStateProblem(exerciseOrRoutine: CustomisedFlags): string | null {
  if (!exerciseOrRoutine.builtIn) return exerciseOrRoutine.customised ? 'is custom but marked Customised' : null;
  return exerciseOrRoutine.archived && !exerciseOrRoutine.customised ? 'is an Archived built-in but not Customised' : null;
}
