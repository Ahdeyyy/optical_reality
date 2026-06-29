<script lang="ts">
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { Image01Icon, Alert02Icon } from '@hugeicons/core-free-icons';
	import { getImage } from '$lib/data/image-db';
	import { cn } from '$lib/utils';

	let {
		imageId,
		alt = '',
		class: className = ''
	}: { imageId: string; alt?: string; class?: string } = $props();

	let src = $state('');
	let missing = $state(false);

	// Resolve the image from IndexedDB (cached) whenever the id changes.
	$effect(() => {
		const id = imageId;
		let active = true;
		src = '';
		missing = false;
		getImage(id).match(
			(dataUrl) => {
				if (!active) return;
				if (dataUrl) src = dataUrl;
				else missing = true;
			},
			() => active && (missing = true)
		);
		return () => {
			active = false;
		};
	});
</script>

{#if src}
	<img {src} {alt} class={className} />
{:else}
	<div
		class={cn(
			'bg-muted text-muted-foreground flex items-center justify-center',
			className
		)}
	>
		<HugeiconsIcon icon={missing ? Alert02Icon : Image01Icon} size={28} strokeWidth={1.5} />
	</div>
{/if}
