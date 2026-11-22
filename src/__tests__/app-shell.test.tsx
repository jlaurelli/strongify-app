import { act, screen } from 'expo-router/testing-library';

import { createSeededTestDatabase } from '@/db/testing/test-database';
import { completeSet, finishWorkout, getWorkout, startWorkout, updateSet } from '@/db/workouts';
import { renderApp, renderStartup } from '@/testing/render-app';

describe('App shell', () => {
  it('opens on History', async () => {
    await renderApp(createSeededTestDatabase());

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'History' })).toBeOnTheScreen();
  });

  it('shows a loading view while the database is being prepared', async () => {
    await renderStartup({ status: 'loading' });

    expect(screen.getByText('Opening your data…')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'History' })).not.toBeOnTheScreen();
  });

  it('shows the error when the database could not be prepared', async () => {
    await renderStartup({ status: 'failed', error: new Error('disk I/O error') });

    expect(screen.getByText('Could not open the database: disk I/O error')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'History' })).not.toBeOnTheScreen();
  });

  it('opens on History once the database is ready', async () => {
    await renderStartup({ status: 'ready', db: createSeededTestDatabase() });

    expect(screen.getByRole('header', { name: 'History' })).toBeOnTheScreen();
  });

  it.each([
    ['/', false],
    ['/workouts/new', false],
    ['/workouts/missing', false],
    ['/workouts/missing/edit', false],
    ['/workout', false],
    ['/workout/routines', false],
    ['/workout/routines/new', false],
    ['/workout/routines/push', false],
    ['/workout/routines/missing', false],
    ['/exercises', false],
    ['/exercises/new', false],
    ['/exercises/archived', false],
    ['/exercises/pull-up', false],
    ['/exercises/pull-up/edit', false],
    ['/settings', false],
    ['/privacy-policy', false],
    ['/active-workout', false],
    ['/', true],
    ['/active-workout', true],
  ])('writes nothing when %s is opened by link (Workout in progress: %s)', async (url, inProgress) => {
    const db = createSeededTestDatabase();
    if (inProgress) startWorkout(db, { routineId: 'push', now: new Date() });
    const changes = () => db.$client.prepare('select total_changes() as n').get();
    const before = changes();

    await renderApp(db, url);
    // Flush effects and resolved promises, so a write made after mount would be counted.
    await act(async () => {});

    expect(screen).toHavePathname(url);
    expect(changes()).toEqual(before);
  });

  it.each(['', '/edit'])('writes nothing when a finished Workout%s is opened by link', async (suffix) => {
    const db = createSeededTestDatabase();
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    const setId = getWorkout(db, id).exercises[0].sets[0].id;
    updateSet(db, setId, { load: 100, reps: 5 });
    completeSet(db, setId, new Date());
    finishWorkout(db, id, new Date());
    const changes = () => db.$client.prepare('select total_changes() as n').get();
    const before = changes();

    await renderApp(db, `/workouts/${id}${suffix}`);
    await act(async () => {});

    expect(screen.getByRole('header', { name: 'Bench Press (Barbell)' })).toBeOnTheScreen();
    expect(changes()).toEqual(before);
  });

  it.each(['', '/edit'])('writes nothing when the Active Workout is opened by link as a past Workout%s', async (suffix) => {
    const db = createSeededTestDatabase();
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    const changes = () => db.$client.prepare('select total_changes() as n').get();
    const before = changes();

    await renderApp(db, `/workouts/${id}${suffix}`);
    await act(async () => {});

    expect(screen.getByText('This Workout is still in progress.')).toBeOnTheScreen();
    expect(changes()).toEqual(before);
  });

  it('writes nothing when a Workout summary is opened by link, even when it would offer a Routine update', async () => {
    const db = createSeededTestDatabase();
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    const setId = getWorkout(db, id).exercises[0].sets[0].id;
    updateSet(db, setId, { load: 100, reps: 5 });
    completeSet(db, setId, new Date());
    finishWorkout(db, id, new Date());
    const changes = () => db.$client.prepare('select total_changes() as n').get();
    const before = changes();

    await renderApp(db, `/workout-summary/${id}`);
    await act(async () => {});

    expect(screen.getByText('Update Push with these changes?')).toBeOnTheScreen();
    expect(changes()).toEqual(before);
  });
});
