<script lang="ts">
	import { columns, isNonCash, type Role, type Values } from '#lib/domain/statement';
	import { toDecimalString } from '#lib/domain/money';
	import Money from './ui/Money.svelte';

	interface Row extends Values {
		id: number;
		name: string;
		role: Role;
	}

	type Block =
		| { kind: 'groups'; groups: { role: Role; label: string; rows: Row[]; values: Values }[] }
		| { kind: 'total'; key: string; label: string; help: string; values: Values };

	interface Props {
		year: number;
		blocks: Block[];
		revenue: Values;
		/** Amounts already typed, as opposed to zero */
		typed: (id: number, column: 'budget' | 'next' | 'previous') => number | null;
		treasury: { start: (number | null)[]; end: (number | null)[] };
	}

	let { year, blocks, revenue, typed, treasury }: Props = $props();

	const headers = $derived([
		`Réalisé ${year - 1}`,
		`${year - 1} à date`,
		`Budget ${year}`,
		`${year} à date`,
		'Atterrissage',
		'Écart au budget',
		`Budget ${year + 1}`
	]);
	const shown = ['previous', 'previousToDate', 'budget', 'toDate', 'forecast'] as const;
	const ratios = ['margin', 'ebe', 'net'];
	const percent = (value: number, base: number) =>
		base ? `${Math.round((value / base) * 100)} %` : '';
	const text = (cents: number | null) => (cents === null ? '' : toDecimalString(cents));
</script>

{#snippet input(row: Row, column: 'budget' | 'next' | 'previous', label: string)}
	<input
		class="control ml-auto w-28 text-right"
		name="{column === 'budget' ? 'current' : column}-{row.id}"
		aria-label="{label}, {row.name}"
		inputmode="text"
		value={text(typed(row.id, column))}
	/>
{/snippet}

<!-- Focusable so keyboard users can scroll the wide table -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="overflow-x-auto" role="region" aria-label="Compte de résultat" tabindex="0">
	<table class="w-full text-right text-sm [&_td]:px-2 [&_th]:px-2">
		<caption class="sr-only">Compte de résultat prévisionnel {year}</caption>
		<thead>
			<tr class="border-line text-muted border-b [&>th]:py-2">
				<th scope="col" class="text-left">En euros</th>
				{#each headers as header (header)}<th scope="col">{header}</th>{/each}
			</tr>
		</thead>
		<tbody>
			{#each blocks as block, index (index)}
				{#if block.kind === 'groups'}
					{#each block.groups as group (group.role)}
						<tr class="font-medium [&>*]:pt-3">
							<th scope="rowgroup" class="text-left">{group.label}</th>
							{#each shown as column (column)}
								<td><Money cents={group.values[column]} /></td>
							{/each}
							<td><Money cents={group.values.forecast - group.values.budget} /></td>
							<td><Money cents={group.values.next} /></td>
						</tr>
						{#each group.rows as row (row.id)}
							<tr class="border-line text-muted border-b [&>*]:py-1">
								<th scope="row" class="pl-5! text-left font-normal">
									{#if row.id}
										<a href="?annee={year}&poste={row.id}#poste">{row.name}</a>
									{:else}
										<a href="/banque/operations">{row.name}</a>
									{/if}
								</th>
								<td>
									{#if isNonCash(row.role)}
										{@render input(row, 'previous', `Réalisé ${year - 1}`)}
									{:else}
										<Money cents={row.previous} />
									{/if}
								</td>
								<td><Money cents={row.previousToDate} /></td>
								<td>
									{#if row.id}{@render input(row, 'budget', `Budget ${year}`)}{/if}
								</td>
								<td><Money cents={row.toDate} /></td>
								<td><Money cents={row.forecast} /></td>
								<td>
									{#if typed(row.id, 'budget') !== null}
										<Money cents={row.forecast - row.budget} />
									{/if}
								</td>
								<td>
									{#if row.id}{@render input(row, 'next', `Budget ${year + 1}`)}{/if}
								</td>
							</tr>
						{/each}
					{/each}
				{:else}
					<tr class="bg-primary-soft font-bold [&>*]:py-2">
						<th scope="row" class="text-left" title={block.help}>{block.label}</th>
						{#each shown as column (column)}
							<td><Money cents={block.values[column]} /></td>
						{/each}
						<td><Money cents={block.values.forecast - block.values.budget} /></td>
						<td><Money cents={block.values.next} /></td>
					</tr>
					{#if ratios.includes(block.key)}
						<tr class="text-muted text-xs">
							<th scope="row" class="pl-5! text-left font-normal">en % du chiffre d’affaires</th>
							{#each columns as column (column)}
								{#if column === 'next'}<td></td>{/if}
								<td>{percent(block.values[column], revenue[column])}</td>
							{/each}
						</tr>
					{/if}
				{/if}
			{/each}
		</tbody>
		<tfoot>
			{#each [['Trésorerie au 1er janvier', treasury.start], ['Trésorerie en fin de période', treasury.end]] as const as [label, amounts] (label)}
				<tr class="border-line border-t font-semibold [&>*]:py-2">
					<th scope="row" class="text-left">{label}</th>
					{#each amounts as cents, index (index)}
						<td>
							{#if cents !== null}<Money {cents} />{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tfoot>
	</table>
</div>
