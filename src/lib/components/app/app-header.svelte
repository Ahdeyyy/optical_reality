<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { HugeiconsIcon } from '@hugeicons/svelte';
	import {
		BookOpen01Icon,
		FileExportIcon,
		FileImportIcon,
		MoreVerticalIcon
	} from '@hugeicons/core-free-icons';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { store } from '$lib/data/store.svelte';
	import { downloadBackup, readBackupFile } from '$lib/data/backup';

	let fileInput = $state<HTMLInputElement | null>(null);

	async function exportData() {
		if (store.projects.length === 0) {
			toast.info('Nothing to export yet — create a project first.');
			return;
		}
		await store.exportBackup().match(
			(backup) => {
				downloadBackup(backup);
				toast.success('Backup downloaded.');
			},
			(e) => toast.error(e.message)
		);
	}

	async function importFile(file: File) {
		const parsed = await readBackupFile(file);
		if (parsed.isErr()) {
			toast.error(parsed.error.message);
			return;
		}
		const imported = await store.importBackup(parsed.value);
		imported.match(
			(count) => toast.success(`Imported ${count} project(s).`),
			(e) => toast.error(e.message)
		);
	}
</script>

<header
	class="bg-background/80 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40 border-b backdrop-blur"
>
	<div class="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
		<a href="/" class="flex items-center gap-2.5">
			<span
				class="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-lg"
			>
				<HugeiconsIcon icon={BookOpen01Icon} size={20} strokeWidth={2} />
			</span>
			<span class="font-display text-lg font-semibold tracking-tight">Optical Reality</span>
		</a>

		<div class="ml-auto flex items-center gap-2">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" size="icon" aria-label="More actions">
							<HugeiconsIcon icon={MoreVerticalIcon} size={18} strokeWidth={2} />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-52">
					<DropdownMenu.Label>Backup</DropdownMenu.Label>
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={exportData} class="gap-2">
						<HugeiconsIcon icon={FileExportIcon} size={16} strokeWidth={2} />
						Export all data
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => fileInput?.click()} class="gap-2">
						<HugeiconsIcon icon={FileImportIcon} size={16} strokeWidth={2} />
						Import from file
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>
</header>

<input
	bind:this={fileInput}
	type="file"
	accept="application/json,.json"
	class="hidden"
	onchange={(e) => {
		const f = e.currentTarget.files?.[0];
		if (f) importFile(f);
		e.currentTarget.value = '';
	}}
/>
