import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import * as ReactNative from 'react-native';

import appConfig from '../../app.json';
import { getSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { DENIED, GRANTED } from '@/testing/permission-responses';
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

  it('shows the app name and version in About', async () => {
    await renderApp(createSeededTestDatabase(), '/settings');

    expect(screen.getByText('About')).toBeOnTheScreen();
    expect(screen.getByText('Strongify')).toBeOnTheScreen();
    expect(screen.getByText(`Version ${appConfig.expo.version}`)).toBeOnTheScreen();
  });

  it('opens the Privacy Policy from About', async () => {
    await renderApp(createSeededTestDatabase(), '/settings');

    await fireEvent.press(screen.getByRole('button', { name: 'Privacy Policy' }));

    expect(screen).toHavePathname('/privacy-policy');
    expect(screen.getByRole('header', { name: 'No account, nothing collected' })).toBeOnTheScreen();
    expect(screen.getByText(/Both are used only for the Rest Timer/)).toBeOnTheScreen();
    expect(screen.getByText(/^Android's Auto Backup may copy/)).toBeOnTheScreen();
  });
});

describe('Settings On-time Alerts', () => {
  it('says nothing when On-time Alerts are allowed', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(GRANTED);
    await renderApp(createSeededTestDatabase(), '/settings');

    expect(screen.queryByText(/may tell you rest is over late/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Allow On-time Alerts' })).not.toBeOnTheScreen();
  });

  it('when On-time Alerts are not allowed, explains and opens the setting', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(DENIED);
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce(GRANTED);
    await renderApp(createSeededTestDatabase(), '/settings');
    expect(await screen.findByText(/may tell you rest is over late/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Allow On-time Alerts' }));

    expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/may tell you rest is over late/)).not.toBeOnTheScreen();
  });

  it('keeps explaining when the lifter comes back without allowing them', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(DENIED);
    jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValueOnce(DENIED);
    await renderApp(createSeededTestDatabase(), '/settings');

    await fireEvent.press(await screen.findByRole('button', { name: 'Allow On-time Alerts' }));

    expect(screen.getByText(/may tell you rest is over late/)).toBeOnTheScreen();
  });

  it('checks again when the lifter comes back to the app', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(DENIED);
    await renderApp(createSeededTestDatabase(), '/settings');
    expect(await screen.findByText(/may tell you rest is over late/)).toBeOnTheScreen();

    // The lifter allows them from the phone's own settings, outside the app.
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(GRANTED);
    await act(async () => changeAppState('background'));
    await act(async () => changeAppState('active'));

    expect(screen.queryByText(/may tell you rest is over late/)).not.toBeOnTheScreen();
  });
});

/** Tells every AppState listener the app moved to `state`, as the phone would. */
function changeAppState(state: ReactNative.AppStateStatus) {
  for (const [type, listener] of jest.mocked(ReactNative.AppState.addEventListener).mock.calls) {
    if (type === 'change') listener(state);
  }
}
