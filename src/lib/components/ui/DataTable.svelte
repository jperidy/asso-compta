<script lang="ts" generics="Row">
	import type { Snippet } from 'svelte';

	interface Props {
		caption: string;
		columns: string[];
		rows: Row[];
		empty?: string;
		cells: Snippet<[Row]>;
	}

	let { caption, columns, rows, empty = 'Aucun élément pour le moment.', cells }: Props = $props();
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
						class="border-line hover:bg-surface border-b align-middle last:border-0 [&>td]:px-3 [&>td]:py-3"
					>
						{@render cells(row)}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
