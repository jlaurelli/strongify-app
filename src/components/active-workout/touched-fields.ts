import type { SetField } from '@/components/set-fields';

/**
 * Set fields the lifter has typed into or stepped since the app started. The database can't tell
 * a typed value from one copied from a Target Set, so this only decides which values are drawn
 * as Placeholder (grey); what completing logs is decided by the stored values. After a restart,
 * typed values on incomplete Sets are drawn grey again, but log exactly the same.
 */
const touched = new Set<string>();

export function markTouched(setId: string, field: SetField): void {
  touched.add(`${setId}:${field}`);
}

export function isTouched(setId: string, field: SetField): boolean {
  return touched.has(`${setId}:${field}`);
}
