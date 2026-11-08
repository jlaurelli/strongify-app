import { randomUUID } from 'expo-crypto';

/** A new ID for a lifter-created row. Built-ins use the catalog's stable IDs instead. */
export function newId(): string {
  return randomUUID();
}
