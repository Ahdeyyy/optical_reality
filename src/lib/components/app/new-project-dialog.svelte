<script lang="ts">
	import { toast } from 'svelte-sonner';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { store } from '$lib/data/store.svelte';
	import { goto } from '$app/navigation';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	let name = $state('');
	let author = $state('');

	const canSubmit = $derived(name.trim().length > 0);

	function reset() {
		name = '';
		author = '';
	}

	function create() {
		if (!canSubmit) return;
		store.createProject({ name, author }).match(
			(project) => {
				toast.success(`Created “${project.name}”`);
				open = false;
				reset();
				goto(`/projects/${project.id}`);
			},
			(e) => toast.error(e.message)
		);
	}
</script>

<Dialog.Root bind:open onOpenChange={(o) => !o && reset()}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>New book</Dialog.Title>
			<Dialog.Description>Each project is one book you're scanning.</Dialog.Description>
		</Dialog.Header>
		<form
			class="space-y-4"
			onsubmit={(e) => {
				e.preventDefault();
				create();
			}}
		>
			<div class="space-y-2">
				<Label for="project-name">Title</Label>
				<Input id="project-name" bind:value={name} placeholder="The Great Gatsby" autofocus />
			</div>
			<div class="space-y-2">
				<Label for="project-author">Author <span class="text-muted-foreground">(optional)</span></Label>
				<Input id="project-author" bind:value={author} placeholder="F. Scott Fitzgerald" />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={() => (open = false)}>Cancel</Button>
				<Button type="submit" disabled={!canSubmit}>Create book</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
