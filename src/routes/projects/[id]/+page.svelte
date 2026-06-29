<script lang="ts">
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import {
		ArrowLeft01Icon,
		PlusSignIcon,
		FileScanIcon,
		FileExportIcon,
		Book02Icon
	} from '@hugeicons/core-free-icons';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { store } from '$lib/data/store.svelte';
	import { getImage } from '$lib/data/image-db';
	import { recognize } from '$lib/media/ocr';
	import PageTile from '$lib/components/app/page-tile.svelte';
	import AddImageDialog from '$lib/components/app/add-image-dialog.svelte';

	const projectId = $derived(page.params.id ?? '');
	const project = $derived(store.getProject(projectId));

	let addOpen = $state(false);
	let scanningAll = $state(false);

	const unscanned = $derived(project?.pages.filter((p) => p.status !== 'scanned') ?? []);
	const scannedCount = $derived(
		project ? project.pages.filter((p) => p.status === 'scanned').length : 0
	);

	async function scanAll() {
		if (!project || scanningAll) return;
		scanningAll = true;
		const targets = project.pages.filter((p) => p.status !== 'scanned');
		let done = 0;
		for (const pg of targets) {
			store.setPageStatus(project.id, pg.id, 'scanning');
			const image = await getImage(pg.imageId);
			if (image.isErr() || !image.value) {
				store.setPageStatus(project.id, pg.id, 'error');
				continue;
			}
			const result = await recognize(image.value);
			result.match(
				(out) =>
					store.setScanResult(project!.id, pg.id, {
						text: out.text,
						confidence: out.confidence,
						status: 'scanned'
					}),
				() => store.setPageStatus(project!.id, pg.id, 'error')
			);
			done += 1;
		}
		scanningAll = false;
		toast.success(`Scanned ${done} page${done === 1 ? '' : 's'}.`);
	}

	function exportText() {
		if (!project) return;
		const body = project.pages
			.map((p, i) => `--- Page ${i + 1} (${p.name}) ---\n\n${p.text || '[not scanned]'}`)
			.join('\n\n');
		const blob = new Blob([`${project.name}\n\n${body}`], { type: 'text/plain' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${project.name.replace(/[^\w-]+/g, '_')}.txt`;
		a.click();
		URL.revokeObjectURL(url);
	}
</script>

<svelte:head><title>{project?.name ?? 'Book'} — Optical Reality</title></svelte:head>

<a href="/" class="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm">
	<HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} />
	All books
</a>

{#if !project}
	{#if store.loaded}
		<div class="flex flex-col items-center gap-3 py-20 text-center">
			<HugeiconsIcon icon={Book02Icon} size={36} strokeWidth={1.5} />
			<p class="text-muted-foreground">This book doesn't exist or was deleted.</p>
			<Button href="/" variant="outline">Back to your books</Button>
		</div>
	{/if}
{:else}
	<div class="mb-6 flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="font-display text-3xl font-semibold tracking-tight">{project.name}</h1>
			{#if project.author}<p class="text-muted-foreground mt-1">by {project.author}</p>{/if}
			<div class="mt-3 flex flex-wrap gap-2">
				<Badge variant="secondary">{project.pages.length} pages</Badge>
				<Badge variant="outline">{scannedCount} scanned</Badge>
			</div>
		</div>
		<div class="flex flex-wrap gap-2">
			{#if project.pages.length > 0}
				<Button variant="outline" class="gap-2" onclick={exportText} disabled={scannedCount === 0}>
					<HugeiconsIcon icon={FileExportIcon} size={17} strokeWidth={2} />
					<span class="hidden sm:inline">Export text</span>
				</Button>
				<Button
					variant="outline"
					class="gap-2"
					onclick={scanAll}
					disabled={scanningAll || unscanned.length === 0}
				>
					<HugeiconsIcon icon={FileScanIcon} size={17} strokeWidth={2} />
					{scanningAll ? 'Scanning…' : `Scan all (${unscanned.length})`}
				</Button>
			{/if}
			<Button class="gap-2" onclick={() => (addOpen = true)}>
				<HugeiconsIcon icon={PlusSignIcon} size={18} strokeWidth={2.5} />
				Add page
			</Button>
		</div>
	</div>

	{#if project.pages.length === 0}
		<div
			class="border-border flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 py-20 text-center"
		>
			<p class="text-muted-foreground max-w-sm text-sm">
				No pages yet. Add photos or scans of this book's pages to start running OCR.
			</p>
			<Button class="gap-2" onclick={() => (addOpen = true)}>
				<HugeiconsIcon icon={PlusSignIcon} size={18} strokeWidth={2.5} />
				Add your first page
			</Button>
		</div>
	{:else}
		<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
			{#each project.pages as pg, i (pg.id)}
				<PageTile {projectId} page={pg} index={i} />
			{/each}
		</div>
	{/if}

	<AddImageDialog {projectId} bind:open={addOpen} />
{/if}
