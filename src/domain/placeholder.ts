import type { ExerciseKind, Performance } from './exercise';

export type TargetSet<K extends ExerciseKind> = Partial<Performance<K>>;

export function placeholderFor<K extends ExerciseKind>(
  target: TargetSet<K> | undefined,
  previous: Performance<K> | undefined,
): Partial<Performance<K>> {
  return { ...previous, ...definedFields(target ?? {}) } as Partial<Performance<K>>;
}

function definedFields(o: object): object {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
