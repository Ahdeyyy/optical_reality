import { ResultAsync, errAsync } from 'neverthrow';

export type ImageError = { type: 'decode' | 'encode' | 'read'; message: string };

export type CompressOptions = {
	/** Longest-edge size in px the image is scaled down to (never up). */
	maxEdge?: number;
	/** JPEG quality 0-1. */
	quality?: number;
};

const DEFAULTS: Required<CompressOptions> = { maxEdge: 2000, quality: 0.82 };

const loadImage = (src: string): ResultAsync<HTMLImageElement, ImageError> =>
	ResultAsync.fromPromise(
		new Promise<HTMLImageElement>((resolve, reject) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error('Could not decode image.'));
			img.src = src;
		}),
		(e): ImageError => ({ type: 'decode', message: String(e) })
	);

const readFileAsDataUrl = (file: Blob): ResultAsync<string, ImageError> =>
	ResultAsync.fromPromise(
		new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result as string);
			reader.onerror = () => reject(new Error('Could not read file.'));
			reader.readAsDataURL(file);
		}),
		(e): ImageError => ({ type: 'read', message: String(e) })
	);

/** Draw an image onto a scaled canvas and re-encode as a JPEG data URL. */
function reencode(img: HTMLImageElement, opts: Required<CompressOptions>): ResultAsync<string, ImageError> {
	const { maxEdge, quality } = opts;
	const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight) || 1);
	const w = Math.max(1, Math.round(img.naturalWidth * scale));
	const h = Math.max(1, Math.round(img.naturalHeight * scale));

	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) return errAsync({ type: 'encode', message: 'Canvas 2D context unavailable.' });
	ctx.drawImage(img, 0, 0, w, h);

	try {
		return ResultAsync.fromSafePromise(Promise.resolve(canvas.toDataURL('image/jpeg', quality)));
	} catch (e) {
		return errAsync({ type: 'encode', message: String(e) });
	}
}

/** Read a File/Blob, downscale and compress it to a portable JPEG data URL. */
export function fileToCompressedDataUrl(
	file: Blob,
	options: CompressOptions = {}
): ResultAsync<string, ImageError> {
	const opts = { ...DEFAULTS, ...options };
	return readFileAsDataUrl(file)
		.andThen(loadImage)
		.andThen((img) => reencode(img, opts));
}

/** Compress an existing data URL (e.g. from a camera canvas). */
export function dataUrlToCompressed(
	dataUrl: string,
	options: CompressOptions = {}
): ResultAsync<string, ImageError> {
	const opts = { ...DEFAULTS, ...options };
	return loadImage(dataUrl).andThen((img) => reencode(img, opts));
}

/** A small thumbnail data URL for grid views. */
export function makeThumbnail(dataUrl: string, maxEdge = 480): ResultAsync<string, ImageError> {
	return dataUrlToCompressed(dataUrl, { maxEdge, quality: 0.7 });
}
