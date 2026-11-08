import type { ExerciseKind, Performance } from './exercise';

/** A Target Set: any field may be left unspecified. */
export type TargetSet<K extends ExerciseKind> = Partial<Performance<K>>;

/**
 * The Placeholder for a Set, field by field: the Target Set's value where it has
 * one, otherwise Previous. Undefined fields have nothing to fall back on.
 */
export function placeholderFor<K extends ExerciseKind>(
  target: TargetSet<K> | undefined,
  previous: Performance<K> | undefined,
): Partial<Performance<K>> {
  return { ...previous, ...definedFields(target ?? {}) } as Partial<Performance<K>>;
}

function definedFields(o: object): object {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
