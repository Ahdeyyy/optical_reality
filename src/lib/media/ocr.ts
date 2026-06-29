import { ResultAsync } from 'neverthrow';
import Tesseract from 'tesseract.js';

export type OcrError = { type: 'ocr'; message: string };

export type OcrProgress = {
	/** Tesseract status string, e.g. "recognizing text". */
	status: string;
	/** 0-1 progress for the current status. */
	progress: number;
};

export type OcrOutput = {
	text: string;
	/** Mean confidence 0-100. */
	confidence: number;
};

/**
 * Run Tesseract OCR over an image (data URL / URL / Blob). Reports progress via
 * the optional callback and resolves to a {@link Result}.
 */
export function recognize(
	image: string | Blob,
	options: { lang?: string; onProgress?: (p: OcrProgress) => void } = {}
): ResultAsync<OcrOutput, OcrError> {
	const { lang = 'eng', onProgress } = options;

	const run = Tesseract.recognize(image, lang, {
		logger: onProgress
			? (m: { status: string; progress: number }) =>
					onProgress({ status: m.status, progress: m.progress })
			: undefined
	}).then((res: { data: { text: string; confidence: number } }) => ({
		text: res.data.text.trim(),
		confidence: Math.round(res.data.confidence)
	}));

	return ResultAsync.fromPromise(run, (e): OcrError => ({ type: 'ocr', message: String(e) }));
}
