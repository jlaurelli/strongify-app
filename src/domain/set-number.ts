/**
 * How Sets are numbered on screen: Warm-up Sets among the Warm-up Sets, every other Set among
 * the Sets that are not Warm-up Sets, so the first Set after two Warm-up Sets is Set 1.
 */
export function setNumbers(sets: readonly { isWarmUp: boolean }[]): number[] {
  return sets.map((set, index) => sets.slice(0, index + 1).filter((s) => s.isWarmUp === set.isWarmUp).length);
}

/** How many Sets are not Warm-up Sets: the m of "Set n of m". */
export function countSetsExcludingWarmUps(sets: readonly { isWarmUp: boolean }[]): number {
  return sets.filter((set) => !set.isWarmUp).length;
}
