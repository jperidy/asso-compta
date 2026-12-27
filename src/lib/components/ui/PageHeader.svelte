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
	<nav aria-label="Retour" class="-my-3">
		<a
			href={back[0]}
			class="text-muted hover:text-primary-dark inline-flex min-h-11 items-center gap-1 font-medium"
		>
			← {back[1]}
		</a>
	</nav>
{/if}

<div class="flex flex-wrap items-center justify-between gap-4">
	<div>
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
		{#if description}<p class="text-muted mt-1">{description}</p>{/if}
	</div>
	<!-- On a phone the buttons make equal columns. Pass them as direct children: a wrapper breaks the grid -->
	<div
		class="grid w-full grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 empty:hidden sm:flex sm:w-auto sm:flex-wrap print:hidden"
	>
		{@render children?.()}
	</div>
</div>
