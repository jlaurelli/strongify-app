/**
 * Where an Exercise or Routine comes from: created by the lifter (custom), shipped with the app
 * and untouched (built-in), or shipped with the app and since Customised. App updates change
 * only `builtIn` items. Separately, any of these can be Archived.
 */
export type ItemOrigin = 'custom' | 'builtIn' | 'builtInCustomised';

/** The stored flags an Exercise or Routine's lifecycle is derived from. */
export type ItemFlags = { builtIn: boolean; customised: boolean; archived: boolean };

/** The origin of an Exercise or Routine. Only built-ins can be Customised, so a custom item stays custom. */
export function itemOrigin(item: Pick<ItemFlags, 'builtIn' | 'customised'>): ItemOrigin {
  if (!item.builtIn) return 'custom';
  return item.customised ? 'builtInCustomised' : 'builtIn';
}

/**
 * Whether the flags make sense together: a custom item is never Customised, and an Archived
 * built-in is always Customised (so an app update can never bring it back).
 */
export function isValidItemState(item: ItemFlags): boolean {
  if (!item.builtIn) return !item.customised;
  return !item.archived || item.customised;
}
