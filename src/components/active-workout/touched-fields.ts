import type { SetField } from '@/components/set-fields';

const touched = new Set<string>();

export function markTouched(setId: string, field: SetField): void {
  touched.add(`${setId}:${field}`);
}

export function isTouched(setId: string, field: SetField): boolean {
  return touched.has(`${setId}:${field}`);
}
