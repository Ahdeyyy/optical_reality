<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import { Toaster } from '$lib/components/ui/sonner';
	import AppHeader from '$lib/components/app/app-header.svelte';
	import { store } from '$lib/data/store.svelte';

	let { children } = $props();

	onMount(() => {
		store.init();
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<div class="bg-background text-foreground min-h-svh">
	<AppHeader />
	<main class="mx-auto max-w-5xl px-4 py-8">
		{@render children()}
	</main>
</div>

<Toaster richColors closeButton position="bottom-right" />
