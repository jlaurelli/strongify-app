import { act, screen } from 'expo-router/testing-library';

import { createSeededTestDatabase } from '@/db/testing/test-database';
import { startWorkout } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

describe('App shell', () => {
  it('opens on History', async () => {
    await renderApp(createSeededTestDatabase());

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'History' })).toBeOnTheScreen();
  });

  it.each([
    ['/', false],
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
});
