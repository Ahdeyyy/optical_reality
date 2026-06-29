import { ResultAsync } from 'neverthrow';
import type { Backup, ImageMap, Project } from './schemas';
import { parseBackup, type StorageError } from './storage';

/** Trigger a browser download of the given backup as a JSON file. */
export function downloadBackup(backup: Backup): void {
	const json = JSON.stringify(backup);
	const blob = new Blob([json], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const stamp = new Date(backup.exportedAt).toISOString().slice(0, 10);
	const a = document.createElement('a');
	a.href = url;
	a.download = `optical-reality-${stamp}.json`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

/** Read a chosen file and validate it into projects + image bytes. */
export function readBackupFile(
	file: File
): ResultAsync<{ projects: Project[]; images: ImageMap }, StorageError> {
	return ResultAsync.fromPromise(
		file.text(),
		(e): StorageError => ({ type: 'parse', message: `Could not read file: ${String(e)}` })
	).andThen((text) => parseBackup(text));
}
