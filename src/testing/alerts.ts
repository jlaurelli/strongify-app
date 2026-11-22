import { act } from 'expo-router/testing-library';
import { Alert } from 'react-native';

export async function pressAlertButton(label: string) {
  const button = jest.mocked(Alert.alert).mock.lastCall?.[2]?.find((b) => b.text === label);
  if (!button) throw new Error(`No "${label}" button in the last Alert`);
  await act(async () => button.onPress?.());
}
