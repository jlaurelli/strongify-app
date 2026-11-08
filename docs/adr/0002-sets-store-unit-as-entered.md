# Sets store weight in the unit it was entered

Each Set stores its weight as the number the lifter entered plus that unit (kg or lb), instead of normalising everything to one canonical unit. The Display Unit only changes how weights are shown (rounded to the nearest 0.5 kg or 1 lb) and the default for new entries, so toggling units never alters history and never accumulates rounding drift. Personal Records and Estimated 1RM compare exact mass across units, never the rounded display value; an untouched pre-filled value keeps its original unit.
