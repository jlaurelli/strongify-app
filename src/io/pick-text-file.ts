import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

/**
 * Opens the system document picker and returns the chosen file's text, or null if the lifter
 * closed the picker. The filter is broad because some Android providers (Drive, Downloads)
 * report .json files as text/plain or application/octet-stream; the caller checks the contents.
 */
export async function pickTextFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
