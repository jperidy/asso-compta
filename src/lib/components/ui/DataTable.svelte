<script lang="ts" generics="Row">
	import type { Snippet } from 'svelte';

	interface Props {
		caption: string;
		columns: string[];
		rows: Row[];
		empty?: string;
		/** A row whose first cell holds a link opens it on click (see `components/rows.ts`) */
		cells: Snippet<[Row]>;
	}

	// On a phone each row becomes a card: every value then says which column it came from.
	// Display rules remove the table semantics in some browsers, hence the explicit roles.
	const label = (table: HTMLTableElement) => {
		table.setAttribute('role', 'table');
		for (const group of table.querySelectorAll('thead, tbody'))
			group.setAttribute('role', 'rowgroup');
		for (const header of table.querySelectorAll('th')) header.setAttribute('role', 'columnheader');
		for (const line of table.querySelectorAll('tr')) line.setAttribute('role', 'row');
		// A column of amounts is right-aligned: its heading follows
		const first = rows.length ? table.tBodies[0]!.rows[0] : undefined;
		for (const [index, header] of [...table.querySelectorAll('th')].entries()) {
			header.classList.toggle(
				'text-right',
				!!first?.cells[index]?.classList.contains('text-right')
			);
		}
		for (const line of rows.length ? table.tBodies[0]!.rows : []) {
			for (const [index, cell] of [...line.cells].entries()) {
				cell.setAttribute('role', 'cell');
				// The first cell names the row and a button says what it does: no label for them
				if (index && columns[index] && columns[index] !== 'Action')
					cell.dataset.label = columns[index];
			}
		}
	};

	let { caption, columns, rows, empty = 'Aucun élément pour le moment.', cells }: Props = $props();
</script>

{#if rows.length === 0}
	<p class="text-muted">{empty}</p>
{:else}
	<!-- Focusable so keyboard users can scroll wide tables -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="relative overflow-x-auto" role="region" aria-label={caption} tabindex="0">
		<table class="w-full text-left max-sm:block" {@attach label}>
			<caption class="sr-only">{caption}</caption>
			<thead class="max-sm:sr-only">
				<tr class="border-line text-muted border-b text-xs tracking-wide uppercase">
					{#each columns as column (column)}<th scope="col" class="px-3 py-2 font-semibold">
							{column}
						</th>{/each}
				</tr>
			</thead>
			<tbody class="max-sm:block">
				{#each rows as row, index (index)}
					<tr
						class={[
							'border-line hover:bg-surface border-b align-middle last:border-0 [&>td]:px-3 [&>td]:py-3',
							'max-sm:block max-sm:py-3',
							// Stacked: the column name floats left of the value
							'max-sm:[&>td]:flow-root max-sm:[&>td]:px-0 max-sm:[&>td]:py-1 max-sm:[&>td]:text-left max-sm:[&>td:empty]:hidden',
							'max-sm:[&>td[data-label]]:pl-32 max-sm:[&>td[data-label]]:before:float-left max-sm:[&>td[data-label]]:before:-ml-32 max-sm:[&>td[data-label]]:before:w-28 max-sm:[&>td[data-label]]:before:text-sm max-sm:[&>td[data-label]]:before:text-muted max-sm:[&>td[data-label]]:before:content-[attr(data-label)]'
						]}
					>
						{@render cells(row)}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
