import { act, screen } from 'expo-router/testing-library';

import { createSeededTestDatabase } from '@/db/testing/test-database';
import { renderApp } from '@/testing/render-app';

describe('App shell', () => {
  it('opens on History', async () => {
    await renderApp(createSeededTestDatabase());

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'History' })).toBeOnTheScreen();
  });

  it.each([
    '/',
    '/workout',
    '/workout/routines',
    '/workout/routines/new',
    '/workout/routines/push',
    '/workout/routines/missing',
    '/exercises',
    '/exercises/new',
    '/exercises/archived',
    '/exercises/pull-up/edit',
    '/settings',
  ])('writes nothing when %s is opened by link', async (url) => {
    const db = createSeededTestDatabase();
    const changes = () => db.$client.prepare('select total_changes() as n').get();
    const before = changes();

    await renderApp(db, url);
    // Flush effects and resolved promises, so a write made after mount would be counted.
    await act(async () => {});

    expect(screen).toHavePathname(url);
    expect(changes()).toEqual(before);
  });
});
