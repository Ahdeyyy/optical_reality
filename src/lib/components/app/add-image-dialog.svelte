<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { Upload04Icon, Camera01Icon } from '@hugeicons/core-free-icons';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Tabs from '$lib/components/ui/tabs';
	import { store } from '$lib/data/store.svelte';
	import { fileToCompressedDataUrl, dataUrlToCompressed } from '$lib/media/image';
	import ImageDropzone from './image-dropzone.svelte';
	import CameraCapture from './camera-capture.svelte';

	let { projectId, open = $bindable(false) }: { projectId: string; open?: boolean } = $props();

	let busy = $state(false);
	let camera = $state<CameraCapture | null>(null);

	async function persistPage(dataUrl: string, name: string) {
		await store.addPage(projectId, { name, imageDataUrl: dataUrl }).match(
			() => toast.success(`Added ${name}`),
			(e) => toast.error(e.message)
		);
	}

	async function handleFiles(files: File[]) {
		busy = true;
		let n = store.getProject(projectId)?.pages.length ?? 0;
		for (const file of files) {
			n += 1;
			const result = await fileToCompressedDataUrl(file);
			if (result.isErr()) {
				toast.error(`Could not import an image: ${result.error.message}`);
				continue;
			}
			await persistPage(result.value, file.name || `Page ${n}`);
		}
		busy = false;
		open = false;
	}

	async function handleCapture(rawDataUrl: string) {
		busy = true;
		const n = (store.getProject(projectId)?.pages.length ?? 0) + 1;
		const result = await dataUrlToCompressed(rawDataUrl);
		if (result.isErr()) {
			toast.error(`Could not save photo: ${result.error.message}`);
		} else {
			await persistPage(result.value, `Page ${n}`);
		}
		busy = false;
		camera?.stop();
		open = false;
	}

	// Stop the camera whenever the dialog closes.
	$effect(() => {
		if (!open) camera?.stop();
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Add a page</Dialog.Title>
			<Dialog.Description>Upload image files or capture a page with your camera.</Dialog.Description>
		</Dialog.Header>

		<Tabs.Root value="upload" class="w-full">
			<Tabs.List class="grid w-full grid-cols-2">
				<Tabs.Trigger value="upload" class="gap-2">
					<HugeiconsIcon icon={Upload04Icon} size={16} strokeWidth={2} />
					Upload
				</Tabs.Trigger>
				<Tabs.Trigger value="camera" class="gap-2" onclick={() => camera?.start()}>
					<HugeiconsIcon icon={Camera01Icon} size={16} strokeWidth={2} />
					Camera
				</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="upload" class="pt-4">
				<ImageDropzone onfiles={handleFiles} disabled={busy} />
			</Tabs.Content>
			<Tabs.Content value="camera" class="pt-4">
				<CameraCapture bind:this={camera} oncapture={handleCapture} />
			</Tabs.Content>
		</Tabs.Root>
	</Dialog.Content>
</Dialog.Root>
