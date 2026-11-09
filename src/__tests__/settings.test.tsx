import { fireEvent, screen } from 'expo-router/testing-library';
import * as ReactNative from 'react-native';

import { getSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { renderApp } from '@/testing/render-app';

describe('Settings', () => {
  it('switches the Display Unit to lb', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('radio', { name: 'lb' }));

    expect(getSettings(db).displayUnit).toBe('lb');
    expect(screen.getByRole('radio', { name: 'lb' })).toBeSelected();
  });

  it('uses Dark theme on first launch and switches to Light', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/settings');
    expect(screen.getByTestId('settings-screen')).toHaveStyle({ backgroundColor: '#000000' });

    await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));

    expect(getSettings(db).theme).toBe('light');
    expect(screen.getByTestId('settings-screen')).toHaveStyle({ backgroundColor: '#ffffff' });
  });

  it('adjusts the default rest time in 15 second steps', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/settings');
    expect(screen.getByText('3:00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add 15 seconds' }));
    expect(getSettings(db).defaultRestSeconds).toBe(195);
    expect(screen.getByText('3:15')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove 15 seconds' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove 15 seconds' }));
    expect(getSettings(db).defaultRestSeconds).toBe(165);
    expect(screen.getByText('2:45')).toBeOnTheScreen();
  });

  it('follows the phone when the theme is System', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    const db = createSeededTestDatabase();
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('radio', { name: 'System' }));

    expect(getSettings(db).theme).toBe('system');
    expect(screen.getByTestId('settings-screen')).toHaveStyle({ backgroundColor: '#ffffff' });
  });
});
