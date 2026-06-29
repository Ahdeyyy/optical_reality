<script lang="ts">
	import { onDestroy } from 'svelte';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { Camera01Icon, RefreshIcon, Alert02Icon } from '@hugeicons/core-free-icons';
	import { Button } from '$lib/components/ui/button';

	let { oncapture }: { oncapture: (dataUrl: string) => void } = $props();

	let video = $state<HTMLVideoElement | null>(null);
	let stream: MediaStream | null = null;
	let error = $state<string | null>(null);
	let active = $state(false);

	export async function start() {
		error = null;
		if (!navigator.mediaDevices?.getUserMedia) {
			error = 'This browser does not support camera access.';
			return;
		}
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' } },
				audio: false
			});
			if (video) {
				video.srcObject = stream;
				await video.play();
			}
			active = true;
		} catch (e) {
			error = e instanceof DOMException ? e.message : 'Could not access the camera.';
			active = false;
		}
	}

	export function stop() {
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		active = false;
	}

	function capture() {
		if (!video || !active) return;
		const canvas = document.createElement('canvas');
		canvas.width = video.videoWidth;
		canvas.height = video.videoHeight;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.drawImage(video, 0, 0);
		oncapture(canvas.toDataURL('image/jpeg', 0.92));
	}

	onDestroy(stop);
</script>

<div class="flex flex-col gap-3">
	<div class="bg-muted relative aspect-[4/3] w-full overflow-hidden rounded-lg border">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={video} class="h-full w-full object-cover" playsinline></video>
		{#if !active}
			<div
				class="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center"
			>
				{#if error}
					<HugeiconsIcon icon={Alert02Icon} size={28} strokeWidth={2} />
					<p class="text-destructive max-w-xs text-sm">{error}</p>
				{:else}
					<HugeiconsIcon icon={Camera01Icon} size={28} strokeWidth={2} />
					<p class="text-sm">Camera is off.</p>
				{/if}
			</div>
		{/if}
	</div>
	<div class="flex justify-center gap-2">
		{#if active}
			<Button onclick={capture} class="gap-2">
				<HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={2} />
				Capture page
			</Button>
			<Button variant="outline" onclick={stop}>Stop</Button>
		{:else}
			<Button onclick={start} class="gap-2">
				<HugeiconsIcon icon={error ? RefreshIcon : Camera01Icon} size={18} strokeWidth={2} />
				{error ? 'Try again' : 'Start camera'}
			</Button>
		{/if}
	</div>
</div>
