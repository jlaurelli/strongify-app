import { File, Paths } from 'expo-file-system';

/**
 * A copy of the lifter's data taken just before an import replaces it, kept in the app's
 * documents until the import succeeds (CODING_STANDARDS.md, "Imports are untrusted").
 */
const copyFile = () => new File(Paths.document, 'strongify-backup-before-import.json');

export async function saveBeforeImportCopy(backupText: string): Promise<void> {
  const file = copyFile();
  file.create({ overwrite: true });
  await file.write(backupText);
}

/** Removes the copy once the import has succeeded. */
export function removeBeforeImportCopy(): void {
  const file = copyFile();
  if (file.exists) file.delete();
}

/** Whether a copy is still saved: an import was interrupted, or failed and changed nothing. */
export function hasBeforeImportCopy(): boolean {
  return copyFile().exists;
}

export function readBeforeImportCopy(): Promise<string> {
  return copyFile().text();
}
