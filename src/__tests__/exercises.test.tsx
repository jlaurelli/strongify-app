import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { Database } from '@/db/database';
import { createExercise, findExercise, getExercise, listExercises, updateExercise } from '@/db/exercises';
import { logFinishedWorkout } from '@/db/testing/log-finished-workout';
import { createSeededTestDatabase } from '@/db/testing/test-database';

import { pressAlertButton } from '@/testing/alerts';
import { renderApp } from '@/testing/render-app';

function logOneSet(db: Database, exerciseId: string) {
  logFinishedWorkout(db, {
    startedAt: new Date('2026-01-05T18:00:00Z'),
    exercises: [{ exerciseId, sets: [{ load: 100, reps: 5 }] }],
  });
}

async function search(text: string) {
  await fireEvent.changeText(screen.getByLabelText('Search Exercises'), text);
}

describe('Exercises tab', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists active Exercises and filters them by name as the lifter types', async () => {
    await renderApp(createSeededTestDatabase(), '/exercises');

    expect(screen.getByRole('button', { name: 'Arnold Press (Dumbbell)' })).toBeOnTheScreen();

    await search('bench');

    expect(screen.getByRole('button', { name: 'Bench Press (Barbell)' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Incline Bench Press (Dumbbell)' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Arnold Press (Dumbbell)' })).not.toBeOnTheScreen();
  });

  it('creates a custom Exercise with a name, Exercise Kind and own rest time', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/exercises');

    await fireEvent.press(screen.getByRole('button', { name: 'New Exercise' }));
    const form = within(screen.getByTestId('new-exercise-screen'));
    await fireEvent.changeText(form.getByLabelText('Name'), 'Farmer Carry');
    await fireEvent.press(form.getByRole('radio', { name: 'Duration' }));
    await fireEvent.press(form.getByRole('radio', { name: 'Own rest time' }));
    await fireEvent.press(form.getByRole('button', { name: 'Add 15 seconds' }));
    await fireEvent.press(form.getByRole('button', { name: 'Save' }));

    expect(listExercises(db).find((e) => e.name === 'Farmer Carry')).toMatchObject({
      kind: 'duration',
      restSeconds: 195,
      builtIn: false,
    });
    expect(screen).toHavePathname('/exercises');
    await search('farmer');
    expect(screen.getByRole('button', { name: 'Farmer Carry' })).toBeOnTheScreen();
  });

  it.each([
    ['a name already used by another active Exercise, ignoring case', ' bench press (BARBELL) ', 'Another Exercise already has that name.'],
    ['an empty name', '   ', 'Give the Exercise a name.'],
  ])('shows a plain message instead of saving %s', async (_, name, message) => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const before = listExercises(db).length;
    await renderApp(db, '/exercises/new');

    const form = within(screen.getByTestId('new-exercise-screen'));
    await fireEvent.changeText(form.getByLabelText('Name'), name);
    await fireEvent.press(form.getByRole('button', { name: 'Save' }));

    expect(alert).toHaveBeenCalledWith("Can't do that", message);
    expect(listExercises(db)).toHaveLength(before);
    expect(screen).toHavePathname('/exercises/new');
  });

  it('renames a built-in Exercise and gives it its own rest time', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/exercises');

    await search('pull-up');
    await fireEvent.press(screen.getByRole('button', { name: 'Pull-up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Exercise' }));
    const form = within(screen.getByTestId('edit-exercise-screen'));
    expect(form.getByLabelText('Name')).toHaveDisplayValue('Pull-up');
    await fireEvent.changeText(form.getByLabelText('Name'), 'Strict Pull-up');
    await fireEvent.press(form.getByRole('radio', { name: 'Own rest time' }));
    await fireEvent.press(form.getByRole('button', { name: 'Save' }));

    expect(getExercise(db, 'pull-up')).toMatchObject({ name: 'Strict Pull-up', restSeconds: 180, customised: true });
    expect(screen).toHavePathname('/exercises/pull-up');
    await act(async () => router.back());
    expect(screen.getByRole('button', { name: 'Strict Pull-up' })).toBeOnTheScreen();
  });

  it('clears an Exercise’s own rest time', async () => {
    const db = createSeededTestDatabase();
    updateExercise(db, 'pull-up', { restSeconds: 90 });
    await renderApp(db, '/exercises/pull-up/edit');

    const form = within(screen.getByTestId('edit-exercise-screen'));
    expect(form.getByText('1:30')).toBeOnTheScreen();
    await fireEvent.press(form.getByRole('radio', { name: 'Default rest time' }));
    await fireEvent.press(form.getByRole('button', { name: 'Save' }));

    expect(getExercise(db, 'pull-up').restSeconds).toBeNull();
  });

  it('refuses to change the Exercise Kind of an Exercise with logged Sets, and explains why', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Farmer Carry', kind: 'weightReps' });
    logOneSet(db, id);
    await renderApp(db, `/exercises/${id}/edit`);

    const form = within(screen.getByTestId('edit-exercise-screen'));
    await fireEvent.press(form.getByRole('radio', { name: 'Duration' }));
    await fireEvent.press(form.getByRole('button', { name: 'Save' }));

    expect(alert).toHaveBeenCalledWith(
      "Can't do that",
      "This Exercise is used in a Routine or Workout, so its Exercise Kind can't change.",
    );
    expect(getExercise(db, id).kind).toBe('weightReps');
  });

  it('asks for confirmation, then deletes an Exercise that was never used', async () => {
    jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Farmer Carry', kind: 'duration' });
    await renderApp(db, '/exercises');

    await search('farmer');
    await fireEvent.press(screen.getByRole('button', { name: 'Farmer Carry' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Exercise' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Exercise' }));
    expect(findExercise(db, id)).not.toBeNull();

    await pressAlertButton('Remove');

    expect(findExercise(db, id)).toBeNull();
    expect(screen).toHavePathname('/exercises');
    expect(screen.queryByRole('button', { name: 'Farmer Carry' })).not.toBeOnTheScreen();
  });

  it('archives an Exercise with history when removed, and restores it from the Archived list', async () => {
    jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Farmer Carry', kind: 'weightReps' });
    logOneSet(db, id);
    await renderApp(db, `/exercises/${id}/edit`);

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Exercise' }));
    await pressAlertButton('Remove');

    expect(getExercise(db, id).archived).toBe(true);
    expect(screen).toHavePathname('/exercises');
    await search('farmer');
    expect(screen.queryByRole('button', { name: 'Farmer Carry' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Archived Exercises' }));
    const archived = within(screen.getByTestId('archived-exercises-screen'));
    await fireEvent.press(archived.getByRole('button', { name: 'Restore Farmer Carry' }));

    expect(getExercise(db, id).archived).toBe(false);
    expect(archived.queryByText('Farmer Carry')).not.toBeOnTheScreen();
  });
});
