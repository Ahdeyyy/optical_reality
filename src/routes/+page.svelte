<script lang="ts">
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import { PlusSignIcon, Book02Icon } from '@hugeicons/core-free-icons';
	import { Button } from '$lib/components/ui/button';
	import { store } from '$lib/data/store.svelte';
	import ProjectCard from '$lib/components/app/project-card.svelte';
	import NewProjectDialog from '$lib/components/app/new-project-dialog.svelte';

	let dialogOpen = $state(false);

	const projects = $derived(store.projects);
</script>

<svelte:head><title>Optical Reality — Scan books with OCR</title></svelte:head>

<div class="mb-8 flex items-end justify-between gap-4">
	<div>
		<h1 class="font-display text-3xl font-semibold tracking-tight">Your books</h1>
		<p class="text-muted-foreground mt-1">Each project is a book you're digitizing page by page.</p>
	</div>
	<Button class="gap-2" onclick={() => (dialogOpen = true)}>
		<HugeiconsIcon icon={PlusSignIcon} size={18} strokeWidth={2.5} />
		<span class="hidden sm:inline">New book</span>
	</Button>
</div>

{#if store.loadError}
	<div class="border-destructive/40 bg-destructive/10 text-destructive mb-6 rounded-lg border p-4 text-sm">
		Couldn't load saved data: {store.loadError.message}
	</div>
{/if}

{#if projects.length === 0}
	<div
		class="border-border flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 py-20 text-center"
	>
		<span class="bg-muted text-muted-foreground flex size-16 items-center justify-center rounded-2xl">
			<HugeiconsIcon icon={Book02Icon} size={32} strokeWidth={1.5} />
		</span>
		<div class="space-y-1">
			<h2 class="font-display text-xl font-semibold">No books yet</h2>
			<p class="text-muted-foreground mx-auto max-w-sm text-sm">
				Create your first book, then add photos or scans of its pages and run OCR on each one.
			</p>
		</div>
		<Button class="gap-2" onclick={() => (dialogOpen = true)}>
			<HugeiconsIcon icon={PlusSignIcon} size={18} strokeWidth={2.5} />
			Create your first book
		</Button>
	</div>
{:else}
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each projects as project (project.id)}
			<ProjectCard {project} />
		{/each}
	</div>
{/if}

<NewProjectDialog bind:open={dialogOpen} />
