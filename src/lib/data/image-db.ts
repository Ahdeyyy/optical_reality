import { ResultAsync, okAsync } from 'neverthrow';
import type { StorageError } from './storage';

/**
 * Image bytes live in IndexedDB (large quota), keyed by `imageId`. The rest of
 * the app stores only those ids in localStorage. Images are kept as data-URL
 * strings so they drop straight into `<img src>` and into export files.
 */

const DB_NAME = 'optical-reality';
const STORE = 'images';
const DB_VERSION = 1;

/** In-memory cache so repeated reads (grid + editor + scan) don't hit IDB. */
const cache = new Map<string, string>();

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
	if (dbPromise) return dbPromise;
	dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
		if (typeof indexedDB === 'undefined') {
			reject(new Error('IndexedDB is not available in this environment.'));
			return;
		}
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error ?? new Error('Could not open IndexedDB.'));
	});
	return dbPromise;
}

const idbError = (e: unknown): StorageError => {
	const isQuota =
		e instanceof DOMException &&
		(e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
	return isQuota
		? { type: 'quota', message: 'Device storage is full — could not save the image.' }
		: { type: 'idb', message: `Image storage error: ${String(e)}` };
};

/** Store (or replace) an image. */
export function putImage(id: string, dataUrl: string): ResultAsync<void, StorageError> {
	cache.set(id, dataUrl);
	return ResultAsync.fromPromise(
		openDb().then(
			(db) =>
				new Promise<void>((resolve, reject) => {
					const tx = db.transaction(STORE, 'readwrite');
					tx.objectStore(STORE).put(dataUrl, id);
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
					tx.onabort = () => reject(tx.error ?? new DOMException('Aborted', 'AbortError'));
				})
		),
		idbError
	);
}

/** Store many images in a single transaction (used by import). */
export function putImages(entries: Record<string, string>): ResultAsync<void, StorageError> {
	const ids = Object.keys(entries);
	if (ids.length === 0) return okAsync(undefined);
	for (const id of ids) cache.set(id, entries[id]);
	return ResultAsync.fromPromise(
		openDb().then(
			(db) =>
				new Promise<void>((resolve, reject) => {
					const tx = db.transaction(STORE, 'readwrite');
					const store = tx.objectStore(STORE);
					for (const id of ids) store.put(entries[id], id);
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
					tx.onabort = () => reject(tx.error ?? new DOMException('Aborted', 'AbortError'));
				})
		),
		idbError
	);
}

/** Read one image's data URL, or `undefined` if it isn't stored. */
export function getImage(id: string): ResultAsync<string | undefined, StorageError> {
	const cached = cache.get(id);
	if (cached !== undefined) return okAsync(cached);
	return ResultAsync.fromPromise(
		openDb().then(
			(db) =>
				new Promise<string | undefined>((resolve, reject) => {
					const tx = db.transaction(STORE, 'readonly');
					const req = tx.objectStore(STORE).get(id);
					req.onsuccess = () => {
						const val = req.result as string | undefined;
						if (typeof val === 'string') cache.set(id, val);
						resolve(typeof val === 'string' ? val : undefined);
					};
					req.onerror = () => reject(req.error);
				})
		),
		idbError
	);
}

/** Delete images by id (no-op for unknown ids). */
export function deleteImages(ids: string[]): ResultAsync<void, StorageError> {
	if (ids.length === 0) return okAsync(undefined);
	for (const id of ids) cache.delete(id);
	return ResultAsync.fromPromise(
		openDb().then(
			(db) =>
				new Promise<void>((resolve, reject) => {
					const tx = db.transaction(STORE, 'readwrite');
					const store = tx.objectStore(STORE);
					for (const id of ids) store.delete(id);
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
					tx.onabort = () => reject(tx.error ?? new DOMException('Aborted', 'AbortError'));
				})
		),
		idbError
	);
}

/** Collect a set of images into an `{ id: dataUrl }` map (used by export). */
export function collectImages(ids: string[]): ResultAsync<Record<string, string>, StorageError> {
	return ResultAsync.combine(ids.map((id) => getImage(id).map((d) => [id, d] as const))).map(
		(pairs) => {
			const out: Record<string, string> = {};
			for (const [id, dataUrl] of pairs) if (dataUrl !== undefined) out[id] = dataUrl;
			return out;
		}
	);
}
