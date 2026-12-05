<script lang="ts" generics="Row">
	import { goto } from '$app/navigation';
	import type { Snippet } from 'svelte';

	interface Props {
		caption: string;
		columns: string[];
		rows: Row[];
		empty?: string;
		cells: Snippet<[Row]>;
		/** Opens a row on click; its first cell must also hold a link, for the keyboard */
		href?: (row: Row) => string;
	}

	function open(event: MouseEvent, row: Row) {
		if ((event.target as HTMLElement).closest('a, button, input, label')) return;
		if (href) goto(href(row));
	}

	let {
		caption,
		columns,
		rows,
		empty = 'Aucun élément pour le moment.',
		cells,
		href
	}: Props = $props();
</script>

{#if rows.length === 0}
	<p class="text-muted">{empty}</p>
{:else}
	<!-- Focusable so keyboard users can scroll wide tables -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="overflow-x-auto" role="region" aria-label={caption} tabindex="0">
		<table class="w-full text-left">
			<caption class="sr-only">{caption}</caption>
			<thead>
				<tr class="border-line text-muted border-b text-xs tracking-wide uppercase">
					{#each columns as column (column)}<th scope="col" class="px-3 py-2 font-semibold">
							{column}
						</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as row, index (index)}
					<tr
						class={[
							'border-line hover:bg-surface border-b align-middle last:border-0 [&>td]:px-3 [&>td]:py-3',
							href && 'cursor-pointer'
						]}
						onclick={(event) => open(event, row)}
					>
						{@render cells(row)}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
