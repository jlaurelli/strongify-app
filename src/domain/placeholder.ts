import type { ExerciseKind, Performance } from './exercise';
import type { Weight, WeightUnit } from './weight';

/** A Target Set: any field may be left unspecified. */
export type TargetSet<K extends ExerciseKind> = Partial<Performance<K>>;

/** Fields the lifter actually typed into a Set; weights are bare numbers in the Display Unit. */
export type TypedFields = {
  weight?: number;
  addedLoad?: number;
  reps?: number;
  durationSeconds?: number;
};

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

/**
 * The Performance logged when the lifter completes a Set. Untouched fields adopt
 * the Placeholder exactly, keeping a pre-filled weight's original unit; typed
 * weights are stored in the Display Unit. Returns null if a field is still missing.
 */
export function completeSet<K extends ExerciseKind>(
  kind: K,
  placeholder: Partial<Performance<K>>,
  typed: TypedFields,
  displayUnit: WeightUnit,
): Performance<K> | null {
  const asWeight = (value: number | undefined): Weight | undefined =>
    value === undefined ? undefined : { value, unit: displayUnit };
  const p = placeholder as Partial<Record<string, unknown>>;
  const pick = <T>(typedValue: T | undefined, key: string) =>
    typedValue !== undefined ? typedValue : (p[key] as T | undefined);

  let result: Record<string, unknown>;
  switch (kind) {
    case 'weightReps':
      result = { weight: pick(asWeight(typed.weight), 'weight'), reps: pick(typed.reps, 'reps') };
      break;
    case 'weightedBodyweight':
      result = {
        addedLoad: pick(asWeight(typed.addedLoad), 'addedLoad'),
        reps: pick(typed.reps, 'reps'),
      };
      break;
    case 'bodyweightReps':
      result = { reps: pick(typed.reps, 'reps') };
      break;
    case 'duration':
      result = { durationSeconds: pick(typed.durationSeconds, 'durationSeconds') };
      break;
    default:
      throw new Error(`Unknown exercise kind: ${kind satisfies never}`);
  }
  if (Object.values(result).some((v) => v === undefined)) return null;
  return result as Performance<K>;
}

function definedFields(o: object): object {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
