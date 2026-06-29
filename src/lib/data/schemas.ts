import * as v from 'valibot';

/**
 * A single scanned page within a project. The image itself lives in IndexedDB
 * (see `image-db.ts`); the page only holds a reference (`imageId`) plus the
 * lightweight text/metadata that is persisted to localStorage.
 */
export const PageSchema = v.object({
	id: v.pipe(v.string(), v.nonEmpty()),
	name: v.pipe(v.string(), v.trim()),
	/** Key into the IndexedDB image store. */
	imageId: v.pipe(v.string(), v.nonEmpty()),
	/** Result of the OCR pass, editable by the user. */
	text: v.string(),
	status: v.picklist(['unscanned', 'scanning', 'scanned', 'error']),
	/** Mean OCR confidence (0-100) when available. */
	confidence: v.nullable(v.number()),
	createdAt: v.number(),
	updatedAt: v.number()
});
export type Page = v.InferOutput<typeof PageSchema>;

export const ProjectSchema = v.object({
	id: v.pipe(v.string(), v.nonEmpty()),
	name: v.pipe(v.string(), v.trim(), v.nonEmpty('Project needs a name.')),
	author: v.optional(v.string(), ''),
	pages: v.array(PageSchema),
	createdAt: v.number(),
	updatedAt: v.number()
});
export type Project = v.InferOutput<typeof ProjectSchema>;

/** Top-level persisted database (references only — no image bytes). */
export const DatabaseSchema = v.object({
	version: v.literal(1),
	projects: v.array(ProjectSchema)
});
export type Database = v.InferOutput<typeof DatabaseSchema>;

const ImageDataUrl = v.pipe(v.string(), v.startsWith('data:'));

/** `imageId -> data URL` map. */
export const ImageMapSchema = v.record(v.string(), ImageDataUrl);
export type ImageMap = v.InferOutput<typeof ImageMapSchema>;

/**
 * Export/import envelope. Carries both the references and the image bytes so a
 * backup is fully self-contained and portable across devices.
 */
export const BackupSchema = v.object({
	kind: v.literal('optical-reality-backup'),
	version: v.literal(1),
	exportedAt: v.number(),
	projects: v.array(ProjectSchema),
	images: ImageMapSchema
});
export type Backup = v.InferOutput<typeof BackupSchema>;

/* ------------------------------------------------------------------ */
/* Legacy v0 format: image bytes were inlined on each page. Kept so we  */
/* can migrate older localStorage data / backups into the IDB layout.   */
/* ------------------------------------------------------------------ */

export const LegacyPageSchema = v.object({
	id: v.string(),
	name: v.string(),
	imageDataUrl: ImageDataUrl,
	text: v.string(),
	status: v.picklist(['unscanned', 'scanning', 'scanned', 'error']),
	confidence: v.nullable(v.number()),
	createdAt: v.number(),
	updatedAt: v.number()
});

export const LegacyProjectSchema = v.object({
	id: v.string(),
	name: v.string(),
	author: v.optional(v.string(), ''),
	pages: v.array(LegacyPageSchema),
	createdAt: v.number(),
	updatedAt: v.number()
});

/** A bare legacy database or legacy backup (both had inline images). */
export const LegacyContainerSchema = v.object({
	projects: v.array(LegacyProjectSchema)
});

export const emptyDatabase = (): Database => ({ version: 1, projects: [] });
