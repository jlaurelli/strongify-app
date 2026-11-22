# Strongify

A personal strength-training log for a single lifter: plan sessions, log them set by set in the gym, and track progress over time.

## Language

### Planning

**Exercise**:
A named movement that can be logged, such as Back Squat or Plank. Either built-in (ships with the app) or custom (created by the lifter); both behave identically.
_Avoid_: Movement, lift, workout

**Exercise Kind**:
What an Exercise measures: weight × reps, bodyweight × reps, weighted bodyweight (Added Load × reps), or duration.
_Avoid_: Exercise type, category

**Added Load**:
The external weight added on top of the lifter's body in a weighted bodyweight Exercise, such as +20 kg on a dip.
_Avoid_: Extra weight, belt weight

**Routine**:
A reusable plan for a session: an ordered list of Exercises, each with Target Sets. Either built-in or custom.
_Avoid_: Template, workout, plan, program

**Target Set**:
A planned Set within a Routine, with optional weight and reps.
_Avoid_: Goal, prescribed set

**Customised**:
The state of a built-in Exercise or Routine that the lifter has edited or Archived. App updates never change a Customised built-in. Only built-ins can be Customised: a custom Exercise or Routine never is, even once edited or Archived.
_Avoid_: Modified, overridden

**Archived**:
The state of an Exercise or Routine that has been removed from use but is kept because history refers to it. Archived items are hidden from pickers.
_Avoid_: Deleted, hidden

### Logging

**Workout**:
One training session that actually happened on a date. Usually started from a Routine, but it is an independent copy: later edits to the Routine never change it.
_Avoid_: Session, log, routine

**Set**:
One logged effort of an Exercise within a Workout, recording weight × reps or a hold duration.
_Avoid_: Entry, rep

**Active Workout**:
The single Workout currently in progress; it ends by being finished (kept in history) or discarded.
_Avoid_: Current session, live workout

**Being Edited**:
The state of a finished Workout open in the editor, with Sets not yet saved. Leaving the editor returns it to an ordinary finished Workout; until then, its incomplete Sets don't count toward history or progress.
_Avoid_: Editing mode, draft, reopened

**Previous**:
What the lifter logged for the corresponding Set the last time they did that Exercise.
_Avoid_: Last time, history value

**Placeholder**:
The value a Set adopts if completed untouched: the Target Set's value if one exists, otherwise Previous.
_Avoid_: Default, suggestion

**Rest Timer**:
A countdown started when a Set is completed, ending at a fixed moment in time.
_Avoid_: Rest clock, break timer

**Rest Time**:
How long the Rest Timer counts down: the Exercise's own rest time if it has one, otherwise the lifter's default rest time (3:00 to start with).
_Avoid_: Rest period, rest duration

**On-time Alerts**:
The phone's permission for the Rest Timer to tell the lifter rest is over exactly when it ends, rather than possibly late to save battery. Some phones withhold it until the lifter allows it.
_Avoid_: Exact alarms (except when naming Android's permission), on-time notifications

**Warm-up Set**:
A Set flagged as preparation; it is excluded from Personal Records and progress figures.
_Avoid_: Ramp set

### Progress

**Personal Record**:
The best performance ever logged for an Exercise by some measure (heaviest weight, most reps at a weight, best Estimated 1RM).
_Avoid_: PR (in prose), best, record

**Estimated 1RM**:
The calculated one-rep maximum implied by a Set's weight and reps.
_Avoid_: e1RM, max

### Units

**Display Unit**:
The lifter's chosen unit (kg or lb) for showing weights and for new entries. Changing it never alters what was logged; each Set keeps the unit it was entered in.
_Avoid_: Unit setting, preferred unit

### Data

**Backup**:
A JSON file holding all of the lifter's data (settings, Exercises, Routines and Workouts), exported from Settings and imported to restore it. Weights keep the value and unit as entered.
_Avoid_: Dump, snapshot, save file
