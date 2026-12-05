<script lang="ts">
	import { page as current } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Button from './Button.svelte';

	interface Props {
		pages: { page: number; count: number; total: number; first: number; last: number };
	}

	let { pages }: Props = $props();

	const link = (number: number) => {
		const query = new SvelteURLSearchParams(current.url.search);
		query.set('page', String(number));
		return `?${query}`;
	};
</script>

{#if pages.count > 1}
	<nav aria-label="Pages de la liste" class="flex flex-wrap items-center gap-3">
		{#if pages.page > 1}
			<Button href={link(pages.page - 1)} variant="secondary">Précédentes</Button>
		{/if}
		<span class="text-muted text-sm">{pages.first} à {pages.last} sur {pages.total}</span>
		{#if pages.page < pages.count}
			<Button href={link(pages.page + 1)} variant="secondary">Suivantes</Button>
		{/if}
	</nav>
{/if}
