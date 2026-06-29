import { Result, ResultAsync, ok, err, okAsync, errAsync } from 'neverthrow';
import {
	emptyDatabase,
	type Backup,
	type Database,
	type ImageMap,
	type Page,
	type Project
} from './schemas';
import { loadDatabase, saveDatabase, type StorageError } from './storage';
import { collectImages, deleteImages, putImage, putImages } from './image-db';

const browser = typeof window !== 'undefined';

const uid = (): string =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID()
		: Math.random().toString(36).slice(2) + Date.now().toString(36);

const now = (): number => Date.now();

type NewPage = { name: string; imageDataUrl: string };
type ScanResult = Pick<Page, 'text' | 'confidence' | 'status'>;

/**
 * Single source of truth. Page references (text + metadata) live in reactive
 * `$state` and mirror to localStorage; the heavy image bytes live in IndexedDB
 * (see `image-db.ts`). Mutators return a {@link Result} so the UI can surface
 * storage failures.
 */
class ProjectStore {
	#db = $state<Database>(emptyDatabase());
	loaded = $state(false);
	loadError = $state<StorageError | null>(null);
	saveError = $state<StorageError | null>(null);

	get projects(): Project[] {
		return this.#db.projects;
	}

	/** Hydrate from localStorage, migrating any legacy inline-image data to IDB. */
	async init(): Promise<void> {
		if (!browser || this.loaded) return;
		const loaded = loadDatabase();
		if (loaded.isErr()) {
			this.loadError = loaded.error;
			this.loaded = true;
			return;
		}
		const result = loaded.value;
		if (result.kind === 'empty') {
			this.#db = emptyDatabase();
		} else if (result.kind === 'current') {
			this.#db = result.db;
		} else {
			// Legacy data: move inlined images into IDB, then persist references.
			const migrated = await putImages(result.images);
			if (migrated.isErr()) {
				this.loadError = migrated.error;
			} else {
				this.#db = result.db;
				this.#persist();
			}
		}
		this.loaded = true;
	}

	getProject(id: string): Project | undefined {
		return this.#db.projects.find((p) => p.id === id);
	}

	getPage(projectId: string, pageId: string): Page | undefined {
		return this.getProject(projectId)?.pages.find((pg) => pg.id === pageId);
	}

	#persist(): Result<Database, StorageError> {
		const snapshot = $state.snapshot(this.#db) as Database;
		return saveDatabase(snapshot)
			.map((db) => {
				this.saveError = null;
				return db;
			})
			.mapErr((e) => {
				this.saveError = e;
				return e;
			});
	}

	createProject(input: { name: string; author?: string }): Result<Project, StorageError> {
		const ts = now();
		const project: Project = {
			id: uid(),
			name: input.name.trim(),
			author: input.author?.trim() ?? '',
			pages: [],
			createdAt: ts,
			updatedAt: ts
		};
		this.#db.projects.unshift(project);
		return this.#persist().map(() => project);
	}

	updateProject(
		id: string,
		patch: Partial<Pick<Project, 'name' | 'author'>>
	): Result<Project, StorageError> {
		const project = this.getProject(id);
		if (!project) return err({ type: 'write', message: 'Project not found.' });
		if (patch.name !== undefined) project.name = patch.name.trim();
		if (patch.author !== undefined) project.author = patch.author.trim();
		project.updatedAt = now();
		return this.#persist().map(() => project);
	}

	deleteProject(id: string): ResultAsync<void, StorageError> {
		const project = this.getProject(id);
		if (!project) return errAsync({ type: 'write', message: 'Project not found.' });
		const imageIds = project.pages.map((pg) => pg.imageId);
		const idx = this.#db.projects.findIndex((p) => p.id === id);
		this.#db.projects.splice(idx, 1);
		const persisted = this.#persist();
		return deleteImages(imageIds).andThen(() => (persisted.isErr() ? err(persisted.error) : ok(undefined)));
	}

	/** Write the image to IDB, then store a lightweight page reference. */
	addPage(projectId: string, input: NewPage): ResultAsync<Page, StorageError> {
		const project = this.getProject(projectId);
		if (!project) return errAsync({ type: 'write', message: 'Project not found.' });
		const imageId = uid();
		return putImage(imageId, input.imageDataUrl).andThen(() => {
			const ts = now();
			const page: Page = {
				id: uid(),
				name: input.name,
				imageId,
				text: '',
				status: 'unscanned',
				confidence: null,
				createdAt: ts,
				updatedAt: ts
			};
			project.pages.push(page);
			project.updatedAt = ts;
			const persisted = this.#persist();
			return persisted.isErr() ? err(persisted.error) : ok(page);
		});
	}

	/** Reflect transient scan progress without forcing a persist on every tick. */
	setPageStatus(projectId: string, pageId: string, status: Page['status']): void {
		const page = this.getPage(projectId, pageId);
		if (page) page.status = status;
	}

	setScanResult(
		projectId: string,
		pageId: string,
		result: ScanResult
	): Result<Page, StorageError> {
		const project = this.getProject(projectId);
		const page = project?.pages.find((pg) => pg.id === pageId);
		if (!project || !page) return err({ type: 'write', message: 'Page not found.' });
		page.text = result.text;
		page.confidence = result.confidence;
		page.status = result.status;
		page.updatedAt = now();
		project.updatedAt = now();
		return this.#persist().map(() => page);
	}

	updatePageText(projectId: string, pageId: string, text: string): Result<Page, StorageError> {
		const project = this.getProject(projectId);
		const page = project?.pages.find((pg) => pg.id === pageId);
		if (!project || !page) return err({ type: 'write', message: 'Page not found.' });
		page.text = text;
		page.updatedAt = now();
		project.updatedAt = now();
		return this.#persist().map(() => page);
	}

	deletePage(projectId: string, pageId: string): ResultAsync<void, StorageError> {
		const project = this.getProject(projectId);
		if (!project) return errAsync({ type: 'write', message: 'Project not found.' });
		const idx = project.pages.findIndex((pg) => pg.id === pageId);
		if (idx === -1) return errAsync({ type: 'write', message: 'Page not found.' });
		const [removed] = project.pages.splice(idx, 1);
		project.updatedAt = now();
		const persisted = this.#persist();
		return deleteImages([removed.imageId]).andThen(() =>
			persisted.isErr() ? err(persisted.error) : ok(undefined)
		);
	}

	/** Build a self-contained export (references + image bytes from IDB). */
	exportBackup(): ResultAsync<Backup, StorageError> {
		const projects = $state.snapshot(this.#db).projects as Project[];
		const ids = projects.flatMap((p) => p.pages.map((pg) => pg.imageId));
		return collectImages(ids).map((images) => ({
			kind: 'optical-reality-backup' as const,
			version: 1 as const,
			exportedAt: now(),
			projects,
			images
		}));
	}

	/** Import a backup: write images to IDB, then merge project references. */
	importBackup(payload: {
		projects: Project[];
		images: ImageMap;
	}): ResultAsync<number, StorageError> {
		return putImages(payload.images).andThen(() => {
			const byId = new Map(this.#db.projects.map((p) => [p.id, p]));
			for (const p of payload.projects) byId.set(p.id, p);
			this.#db = { version: 1, projects: [...byId.values()] };
			const persisted = this.#persist();
			return persisted.isErr() ? err(persisted.error) : ok(payload.projects.length);
		});
	}
}

export const store = new ProjectStore();
export { ok, err, okAsync, Result, ResultAsync };
