<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		back?: [href: string, label: string];
		children?: Snippet;
	}

	let { title, description, back, children }: Props = $props();
</script>

<svelte:head><title>{title} - Gestion</title></svelte:head>

{#if back}
	<nav aria-label="Retour" class="-mb-3">
		<a href={back[0]} class="text-muted hover:text-primary-dark font-medium">← {back[1]}</a>
	</nav>
{/if}

<div class="flex flex-wrap items-center justify-between gap-4">
	<div>
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
		{#if description}<p class="text-muted mt-1">{description}</p>{/if}
	</div>
	<div class="flex flex-wrap gap-2">{@render children?.()}</div>
</div>
