export function setNumbers(sets: readonly { isWarmUp: boolean }[]): number[] {
  return sets.map((set, index) => sets.slice(0, index + 1).filter((s) => s.isWarmUp === set.isWarmUp).length);
}

export function countSetsExcludingWarmUps(sets: readonly { isWarmUp: boolean }[]): number {
  return sets.filter((set) => !set.isWarmUp).length;
}
