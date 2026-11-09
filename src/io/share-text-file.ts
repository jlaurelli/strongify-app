import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export class SharingUnavailable extends Error {
  constructor() {
    super('This phone cannot share files');
    this.name = 'SharingUnavailable';
  }
}

/**
 * Writes `text` to a file named `name` in the app's cache and opens the share sheet with it,
 * so the lifter can save it to Drive or send it somewhere. Resolves when the sheet closes.
 */
export async function shareTextFile(name: string, text: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailable();
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}
