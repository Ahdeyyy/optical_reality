<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { Book02Icon, MoreVerticalIcon, Delete02Icon, TextIcon } from '@hugeicons/core-free-icons';
	import * as Card from '$lib/components/ui/card';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { buttonVariants } from '$lib/components/ui/button';
	import { store } from '$lib/data/store.svelte';
	import type { Project } from '$lib/data/schemas';
	import PageImage from './page-image.svelte';

	let { project }: { project: Project } = $props();

	let confirmOpen = $state(false);

	const coverId = $derived(project.pages[0]?.imageId);
	const scanned = $derived(project.pages.filter((p) => p.status === 'scanned').length);

	async function remove() {
		confirmOpen = false;
		await store.deleteProject(project.id).match(
			() => toast.success(`Deleted “${project.name}”`),
			(e) => toast.error(e.message)
		);
	}
</script>

<Card.Root class="group relative overflow-hidden p-0 transition-shadow hover:shadow-md">
	<a href="/projects/{project.id}" class="flex flex-col">
		<div class="bg-muted relative aspect-[3/2] w-full overflow-hidden">
			{#if coverId}
				<PageImage imageId={coverId} class="h-full w-full object-cover" />
			{:else}
				<div class="text-muted-foreground flex h-full items-center justify-center">
					<HugeiconsIcon icon={Book02Icon} size={40} strokeWidth={1.5} />
				</div>
			{/if}
		</div>
		<Card.Header class="gap-1 p-4 pb-2">
			<Card.Title class="font-display line-clamp-1 text-base">{project.name}</Card.Title>
			{#if project.author}
				<Card.Description class="line-clamp-1">{project.author}</Card.Description>
			{/if}
		</Card.Header>
		<Card.Footer class="flex items-center gap-2 p-4 pt-0">
			<Badge variant="secondary">{project.pages.length} page{project.pages.length === 1 ? '' : 's'}</Badge>
			{#if scanned > 0}
				<Badge variant="outline" class="gap-1">
					<HugeiconsIcon icon={TextIcon} size={12} strokeWidth={2} />
					{scanned} scanned
				</Badge>
			{/if}
		</Card.Footer>
	</a>

	<div class="absolute right-2 top-2">
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="secondary"
						size="icon"
						class="size-8 opacity-0 shadow-sm group-hover:opacity-100 focus-visible:opacity-100"
						aria-label="Project actions"
					>
						<HugeiconsIcon icon={MoreVerticalIcon} size={16} strokeWidth={2} />
					</Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end">
				<DropdownMenu.Item variant="destructive" class="gap-2" onSelect={() => (confirmOpen = true)}>
					<HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
					Delete book
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</Card.Root>

<AlertDialog.Root bind:open={confirmOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete “{project.name}”?</AlertDialog.Title>
			<AlertDialog.Description>
				This removes the book and all {project.pages.length} of its pages and scans. This cannot be undone.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action class={buttonVariants({ variant: 'destructive' })} onclick={remove}>
				Delete
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
