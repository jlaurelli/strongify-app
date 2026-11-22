import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { allowOnTimeAlerts, onTimeAlertsAllowed } from '@/io/rest-timer-notification';

export function OnTimeAlertsSetting() {
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    let current = true;
    const check = () =>
      void onTimeAlertsAllowed().then((result) => {
        if (current) setAllowed(result);
      });
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  async function allow() {
    try {
      setAllowed(await allowOnTimeAlerts());
    } catch (error) {
      console.warn('Could not open the On-time Alerts setting', error);
    }
  }

  if (allowed) return null;
  return (
    <View style={styles.section}>
      <ThemedText type="subtitle">On-time Alerts</ThemedText>
      <ThemedText themeColor="textSecondary">
        The Rest Timer may tell you rest is over late: this phone doesn’t allow On-time Alerts.
      </ThemedText>
      <ActionButton label="Allow On-time Alerts" onPress={allow} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
