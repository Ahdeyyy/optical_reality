import { Result, ok, err } from 'neverthrow';
import * as v from 'valibot';
import {
	BackupSchema,
	DatabaseSchema,
	LegacyContainerSchema,
	emptyDatabase,
	type Database,
	type ImageMap,
	type Project
} from './schemas';

const STORAGE_KEY = 'optical-reality:db';

export type StorageError =
	| { type: 'unavailable'; message: string }
	| { type: 'parse'; message: string; issues?: string[] }
	| { type: 'quota'; message: string }
	| { type: 'idb'; message: string }
	| { type: 'write'; message: string };

const uid = (): string =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID()
		: Math.random().toString(36).slice(2) + Date.now().toString(36);

const hasLocalStorage = (): boolean => {
	try {
		return typeof localStorage !== 'undefined';
	} catch {
		return false;
	}
};

/** Split a legacy (inline-image) container into a reference db + an image map. */
function migrateLegacy(container: v.InferOutput<typeof LegacyContainerSchema>): {
	db: Database;
	images: ImageMap;
} {
	const images: ImageMap = {};
	const projects: Project[] = container.projects.map((p) => ({
		id: p.id,
		name: p.name,
		author: p.author ?? '',
		createdAt: p.createdAt,
		updatedAt: p.updatedAt,
		pages: p.pages.map((pg) => {
			const imageId = uid();
			images[imageId] = pg.imageDataUrl;
			return {
				id: pg.id,
				name: pg.name,
				imageId,
				text: pg.text,
				status: pg.status,
				confidence: pg.confidence,
				createdAt: pg.createdAt,
				updatedAt: pg.updatedAt
			};
		})
	}));
	return { db: { version: 1, projects }, images };
}

export type LoadResult =
	| { kind: 'empty' }
	| { kind: 'current'; db: Database }
	| { kind: 'legacy'; db: Database; images: ImageMap };

/** Load references from localStorage, detecting and migrating legacy data. */
export function loadDatabase(): Result<LoadResult, StorageError> {
	if (!hasLocalStorage()) {
		return err({ type: 'unavailable', message: 'localStorage is not available.' });
	}

	let raw: string | null;
	try {
		raw = localStorage.getItem(STORAGE_KEY);
	} catch (e) {
		return err({ type: 'unavailable', message: `Could not read localStorage: ${String(e)}` });
	}
	if (!raw) return ok({ kind: 'empty' });

	let json: unknown;
	try {
		json = JSON.parse(raw);
	} catch {
		return err({ type: 'parse', message: 'Saved data is not valid JSON.' });
	}

	const current = v.safeParse(DatabaseSchema, json);
	if (current.success) return ok({ kind: 'current', db: current.output });

	const legacy = v.safeParse(LegacyContainerSchema, json);
	if (legacy.success) {
		const { db, images } = migrateLegacy(legacy.output);
		return ok({ kind: 'legacy', db, images });
	}

	return err({
		type: 'parse',
		message: 'Saved data does not match the expected format.',
		issues: current.issues.map((i) => i.message)
	});
}

/** Validate and persist references to localStorage. */
export function saveDatabase(db: Database): Result<Database, StorageError> {
	if (!hasLocalStorage()) {
		return err({ type: 'unavailable', message: 'localStorage is not available.' });
	}

	const parsed = v.safeParse(DatabaseSchema, db);
	if (!parsed.success) {
		return err({
			type: 'parse',
			message: 'Refusing to save data that fails validation.',
			issues: parsed.issues.map((i) => i.message)
		});
	}

	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.output));
		return ok(parsed.output);
	} catch (e) {
		const isQuota =
			e instanceof DOMException &&
			(e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
		return isQuota
			? err({ type: 'quota', message: 'Could not save references — localStorage is full.' })
			: err({ type: 'write', message: `Could not save: ${String(e)}` });
	}
}

/**
 * Parse an imported file into projects + an image map. Accepts the current
 * backup envelope, a legacy backup/db with inline images, or a bare reference
 * database (no bytes).
 */
export function parseBackup(
	rawText: string
): Result<{ projects: Project[]; images: ImageMap }, StorageError> {
	let json: unknown;
	try {
		json = JSON.parse(rawText);
	} catch {
		return err({ type: 'parse', message: 'That file is not valid JSON.' });
	}

	const backup = v.safeParse(BackupSchema, json);
	if (backup.success) {
		return ok({ projects: backup.output.projects, images: backup.output.images });
	}

	const legacy = v.safeParse(LegacyContainerSchema, json);
	if (legacy.success) {
		const { db, images } = migrateLegacy(legacy.output);
		return ok({ projects: db.projects, images });
	}

	const bareDb = v.safeParse(DatabaseSchema, json);
	if (bareDb.success) {
		return ok({ projects: bareDb.output.projects, images: {} });
	}

	return err({
		type: 'parse',
		message: 'That file is not a recognized Optical Reality backup.',
		issues: backup.issues.map((i) => i.message)
	});
}

export { emptyDatabase };
