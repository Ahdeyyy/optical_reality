<script lang="ts">
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { Upload04Icon } from '@hugeicons/core-free-icons';
	import { cn } from '$lib/utils';

	let {
		onfiles,
		disabled = false
	}: { onfiles: (files: File[]) => void; disabled?: boolean } = $props();

	let dragging = $state(false);
	let input = $state<HTMLInputElement | null>(null);

	function pick(list: FileList | null) {
		if (!list) return;
		const files = Array.from(list).filter((f) => f.type.startsWith('image/'));
		if (files.length) onfiles(files);
	}
</script>

<button
	type="button"
	{disabled}
	onclick={() => input?.click()}
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={(e) => {
		e.preventDefault();
		dragging = false;
		pick(e.dataTransfer?.files ?? null);
	}}
	class={cn(
		'border-border bg-muted/30 hover:bg-muted/60 flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors',
		dragging && 'border-primary bg-primary/10',
		disabled && 'pointer-events-none opacity-60'
	)}
>
	<span
		class="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full"
	>
		<HugeiconsIcon icon={Upload04Icon} size={24} strokeWidth={2} />
	</span>
	<span class="space-y-1">
		<span class="block text-sm font-medium">Drop images here or click to browse</span>
		<span class="text-muted-foreground block text-xs">PNG, JPG — one per page. You can add several at once.</span>
	</span>
	<input
		bind:this={input}
		type="file"
		accept="image/*"
		multiple
		class="hidden"
		onchange={(e) => {
			pick(e.currentTarget.files);
			e.currentTarget.value = '';
		}}
	/>
</button>
