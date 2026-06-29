<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import {
		FileScanIcon,
		Edit02Icon,
		Delete02Icon,
		CheckmarkCircle02Icon,
		Alert02Icon,
		Loading03Icon
	} from '@hugeicons/core-free-icons';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Progress } from '$lib/components/ui/progress';
	import { store } from '$lib/data/store.svelte';
	import { getImage } from '$lib/data/image-db';
	import { recognize } from '$lib/media/ocr';
	import type { Page } from '$lib/data/schemas';
	import PageImage from './page-image.svelte';

	let { projectId, page, index }: { projectId: string; page: Page; index: number } = $props();

	let scanning = $state(false);
	let progress = $state(0);
	let phase = $state('');

	async function scan() {
		if (scanning) return;
		scanning = true;
		progress = 0;
		phase = 'starting';
		store.setPageStatus(projectId, page.id, 'scanning');

		const image = await getImage(page.imageId);
		if (image.isErr() || !image.value) {
			store.setPageStatus(projectId, page.id, 'error');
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
				store
					.setScanResult(projectId, page.id, {
						text: out.text,
						confidence: out.confidence,
						status: 'scanned'
					})
					.mapErr((e) => toast.error(e.message));
				toast.success(`Scanned ${page.name} (${out.confidence}% confidence)`);
			},
			(err) => {
				store.setPageStatus(projectId, page.id, 'error');
				toast.error(`Scan failed: ${err.message}`);
			}
		);
		scanning = false;
	}

	async function remove() {
		await store.deletePage(projectId, page.id).mapErr((e) => toast.error(e.message));
	}
</script>

<Card.Root class="overflow-hidden p-0">
	<a href="/projects/{projectId}/pages/{page.id}" class="block">
		<div class="bg-muted relative aspect-[3/4] w-full overflow-hidden">
			<PageImage imageId={page.imageId} alt={page.name} class="h-full w-full object-cover" />
			<span
				class="bg-background/80 text-foreground absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-xs backdrop-blur"
			>
				{String(index + 1).padStart(2, '0')}
			</span>
			<div class="absolute right-2 top-2">
				{#if page.status === 'scanned'}
					<Badge class="gap-1 bg-emerald-600 text-white">
						<HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} strokeWidth={2.5} />
						{page.confidence ?? ''}%
					</Badge>
				{:else if page.status === 'error'}
					<Badge variant="destructive" class="gap-1">
						<HugeiconsIcon icon={Alert02Icon} size={12} strokeWidth={2.5} /> error
					</Badge>
				{:else if scanning || page.status === 'scanning'}
					<Badge variant="secondary" class="gap-1">
						<HugeiconsIcon icon={Loading03Icon} size={12} strokeWidth={2.5} class="animate-spin" />
						scanning
					</Badge>
				{:else}
					<Badge variant="outline" class="bg-background/80 backdrop-blur">unscanned</Badge>
				{/if}
			</div>
		</div>
	</a>

	<div class="space-y-2 p-3">
		{#if scanning}
			<div class="space-y-1">
				<Progress value={progress} />
				<p class="text-muted-foreground truncate text-xs">{phase} {progress ? `· ${progress}%` : ''}</p>
			</div>
		{:else}
			<p class="text-muted-foreground line-clamp-2 min-h-[2rem] text-xs">
				{page.text ? page.text.slice(0, 120) : 'No text yet — scan this page.'}
			</p>
		{/if}
		<div class="flex items-center gap-1">
			<Button size="sm" variant="default" class="h-8 flex-1 gap-1.5" onclick={scan} disabled={scanning}>
				<HugeiconsIcon icon={FileScanIcon} size={15} strokeWidth={2} />
				{page.status === 'scanned' ? 'Re-scan' : 'Scan'}
			</Button>
			<Button
				size="icon"
				variant="outline"
				class="h-8 w-8"
				aria-label="Edit page"
				href="/projects/{projectId}/pages/{page.id}"
			>
				<HugeiconsIcon icon={Edit02Icon} size={15} strokeWidth={2} />
			</Button>
			<Button
				size="icon"
				variant="outline"
				class="text-muted-foreground hover:text-destructive h-8 w-8"
				aria-label="Delete page"
				onclick={remove}
			>
				<HugeiconsIcon icon={Delete02Icon} size={15} strokeWidth={2} />
			</Button>
		</div>
	</div>
</Card.Root>
