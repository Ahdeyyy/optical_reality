<script lang="ts">
	import { page as appPage } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import {
		ArrowLeft01Icon,
		FileScanIcon,
		Tick02Icon,
		CheckmarkCircle02Icon
	} from '@hugeicons/core-free-icons';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Progress } from '$lib/components/ui/progress';
	import { store } from '$lib/data/store.svelte';
	import { getImage } from '$lib/data/image-db';
	import { recognize } from '$lib/media/ocr';
	import PageImage from '$lib/components/app/page-image.svelte';

	const projectId = $derived(appPage.params.id ?? '');
	const pageId = $derived(appPage.params.pageId ?? '');
	const project = $derived(store.getProject(projectId));
	const current = $derived(store.getPage(projectId, pageId));

	const index = $derived(project?.pages.findIndex((p) => p.id === pageId) ?? -1);
	const prev = $derived(index > 0 ? project?.pages[index - 1] : undefined);
	const next = $derived(
		project && index >= 0 && index < project.pages.length - 1 ? project.pages[index + 1] : undefined
	);

	let draft = $state('');
	let loadedId = $state('');

	// Re-seed the editor whenever we land on a different page.
	$effect(() => {
		if (current && current.id !== loadedId) {
			draft = current.text;
			loadedId = current.id;
		}
	});

	const dirty = $derived(current ? draft !== current.text : false);

	let scanning = $state(false);
	let progress = $state(0);
	let phase = $state('');

	function save() {
		if (!current) return;
		store.updatePageText(projectId, current.id, draft).match(
			() => toast.success('Saved'),
			(e) => toast.error(e.message)
		);
	}

	async function scan() {
		if (!current || scanning) return;
		scanning = true;
		progress = 0;
		phase = 'starting';
		store.setPageStatus(projectId, current.id, 'scanning');
		const image = await getImage(current.imageId);
		if (image.isErr() || !image.value) {
			store.setPageStatus(projectId, current.id, 'error');
			toast.error('Could not load this page image.');
			scanning = false;
			return;
		}
		const result = await recognize(image.value, {
			onProgress: (p) => {
				phase = p.status;
				if (p.status === 'recognizing text') progress = Math.round(p.progress * 100);
			}
		});
		result.match(
			(out) => {
				draft = out.text;
				store
					.setScanResult(projectId, current!.id, {
						text: out.text,
						confidence: out.confidence,
						status: 'scanned'
					})
					.mapErr((e) => toast.error(e.message));
				loadedId = current!.id;
				toast.success(`Scanned at ${out.confidence}% confidence`);
			},
			(err) => {
				store.setPageStatus(projectId, current!.id, 'error');
				toast.error(`Scan failed: ${err.message}`);
			}
		);
		scanning = false;
	}
</script>

<svelte:head><title>{current?.name ?? 'Page'} — Optical Reality</title></svelte:head>

{#if !current}
	{#if store.loaded}
		<div class="py-20 text-center">
			<p class="text-muted-foreground">This page doesn't exist.</p>
			<Button href="/projects/{projectId}" variant="outline" class="mt-4">Back to book</Button>
		</div>
	{/if}
{:else}
	<div class="mb-4 flex items-center justify-between gap-2">
		<a
			href="/projects/{projectId}"
			class="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
		>
			<HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} />
			{project?.name ?? 'Book'}
		</a>
		<div class="flex items-center gap-1.5">
			<Button variant="ghost" size="sm" href={prev ? `/projects/${projectId}/pages/${prev.id}` : undefined} disabled={!prev}>
				Prev
			</Button>
			<span class="text-muted-foreground font-mono text-xs">
				{index + 1} / {project?.pages.length}
			</span>
			<Button variant="ghost" size="sm" href={next ? `/projects/${projectId}/pages/${next.id}` : undefined} disabled={!next}>
				Next
			</Button>
		</div>
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<div class="lg:sticky lg:top-24 lg:self-start">
			<div class="bg-muted overflow-hidden rounded-xl border">
				<PageImage imageId={current.imageId} alt={current.name} class="w-full object-contain" />
			</div>
			<div class="mt-3 flex items-center gap-2">
				<Button class="flex-1 gap-2" onclick={scan} disabled={scanning}>
					<HugeiconsIcon icon={FileScanIcon} size={18} strokeWidth={2} />
					{scanning ? 'Scanning…' : current.status === 'scanned' ? 'Re-scan page' : 'Scan page'}
				</Button>
				{#if current.status === 'scanned' && current.confidence !== null}
					<Badge class="gap-1 bg-emerald-600 text-white">
						<HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} strokeWidth={2.5} />
						{current.confidence}%
					</Badge>
				{/if}
			</div>
			{#if scanning}
				<div class="mt-2 space-y-1">
					<Progress value={progress} />
					<p class="text-muted-foreground text-xs">{phase} {progress ? `· ${progress}%` : ''}</p>
				</div>
			{/if}
		</div>

		<div class="flex flex-col">
			<div class="mb-2 flex items-center justify-between">
				<h2 class="font-display text-lg font-semibold">Text</h2>
				<div class="flex items-center gap-2">
					{#if dirty}
						<span class="text-muted-foreground text-xs">Unsaved changes</span>
					{:else if current.text}
						<span class="text-muted-foreground inline-flex items-center gap-1 text-xs">
							<HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={2.5} /> Saved
						</span>
					{/if}
					<Button size="sm" onclick={save} disabled={!dirty}>Save</Button>
				</div>
			</div>
			<Textarea
				bind:value={draft}
				onblur={() => dirty && save()}
				placeholder="Scan the page, then correct the recognized text here…"
				class="min-h-[60vh] flex-1 font-mono text-sm leading-relaxed"
			/>
			<p class="text-muted-foreground mt-2 text-xs">
				{draft.length} characters · changes save to this device's storage. Use Export in the header to move to another device.
			</p>
		</div>
	</div>
{/if}
