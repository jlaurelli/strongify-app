import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { allowNotifyingOnTime, canNotifyOnTime } from '@/io/rest-timer-notification';

/**
 * Shown in Settings only when Android won't let the Rest Timer notification arrive on time
 * (exact alarms not allowed, the default on Android 14+): explains it and opens the system setting.
 */
export function RestTimerAlertsSetting() {
  const [onTime, setOnTime] = useState(true);

  useEffect(() => {
    let current = true;
    void canNotifyOnTime().then((allowed) => {
      if (current) setOnTime(allowed);
    });
    return () => {
      current = false;
    };
  }, []);

  async function allow() {
    try {
      setOnTime(await allowNotifyingOnTime());
    } catch (error) {
      console.warn('Could not open the exact alarm setting', error);
    }
  }

  if (onTime) return null;
  return (
    <View style={styles.section}>
      <ThemedText type="subtitle">Rest Timer alerts</ThemedText>
      <ThemedText themeColor="textSecondary">
        Rest Timer alerts may arrive late: this phone doesn’t let Strongify set exact alarms.
      </ThemedText>
      <ActionButton label="Allow on-time alerts" onPress={allow} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
});
