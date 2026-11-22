import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

export async function pickTextFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // External: some Android providers (Drive, Downloads) report .json files as text/plain or
    // application/octet-stream.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
