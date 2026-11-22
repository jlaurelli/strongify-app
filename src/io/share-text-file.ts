import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export class SharingUnavailable extends Error {
  constructor() {
    super('This phone cannot share files');
    this.name = 'SharingUnavailable';
  }
}

export async function shareTextFile(name: string, text: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailable();
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}
