/** The day a Workout happened, as the phone's locale writes it, e.g. "Tue, Mar 3, 2026". */
export function workoutDateText(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/** A time of day, as the phone's locale writes it, e.g. "6:00 PM". */
export function workoutTimeText(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
