import { File, Paths } from 'expo-file-system';

const copyFile = () => new File(Paths.document, 'strongify-backup-before-import.json');

export async function saveBeforeImportCopy(backupText: string): Promise<void> {
  const file = copyFile();
  file.create({ overwrite: true });
  await file.write(backupText);
}

export function removeBeforeImportCopy(): void {
  const file = copyFile();
  if (file.exists) file.delete();
}

export function hasBeforeImportCopy(): boolean {
  return copyFile().exists;
}

export function readBeforeImportCopy(): Promise<string> {
  return copyFile().text();
}
