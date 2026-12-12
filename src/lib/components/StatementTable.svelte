<script lang="ts">
	import { button, control } from '#lib/components/ui/styles';
	import { useMounted } from './ui/mounted.svelte';
	import { columns, isNonCash, type Role, type Values } from '#lib/domain/statement';
	import { toDecimalString } from '#lib/domain/money';
	import { SvelteSet } from 'svelte/reactivity';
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

	// Past years on grey, the year in progress on white with its forecast set apart, next year dashed
	const headers = $derived([
		{ label: 'Réalisé', tone: 'bg-slate-100' },
		{ label: 'à la même date', tone: 'bg-slate-100 text-muted' },
		{ label: 'Budget', tone: 'border-l-2 border-primary' },
		{ label: 'Réalisé à date', tone: '' },
		{ label: 'Atterrissage', tone: 'bg-amber-50 font-semibold' },
		{ label: 'Écart au budget', tone: '' },
		{ label: 'Budget', tone: 'border-l-2 border-dashed border-slate-400' }
	]);
	// Everything stays visible without JavaScript
	const mounted = useMounted();
	const expanded = new SvelteSet<Role>();
	const allRoles = $derived(
		blocks.flatMap((block) => (block.kind === 'groups' ? block.groups.map((g) => g.role) : []))
	);
	const allOpen = $derived(allRoles.every((role) => expanded.has(role)));
	const toggle = (role: Role) => {
		if (!expanded.delete(role)) expanded.add(role);
	};
	const toggleAll = () => {
		if (allOpen) expanded.clear();
		else for (const role of allRoles) expanded.add(role);
	};

	const shown = ['previous', 'previousToDate', 'budget', 'toDate', 'forecast'] as const;
	const ratios = ['margin', 'ebe', 'net'];
	const percent = (value: number, base: number) =>
		base ? `${Math.round((value / base) * 100)} %` : '';
	const text = (cents: number | null) => (cents === null ? '' : toDecimalString(cents));
</script>

<!-- Amounts are signed, so a positive gap is always good news -->
{#snippet gap(cents: number)}
	<span class={[cents > 0 && 'text-green-800', cents < 0 && 'text-red-800']}>
		{cents > 0 ? '+' : ''}<Money {cents} />
	</span>
{/snippet}

{#snippet input(row: Row, column: 'budget' | 'next' | 'previous', label: string)}
	<input
		class="{control} ml-auto w-28 text-right"
		name="{column === 'budget' ? 'current' : column}-{row.id}"
		aria-label="{label}, {row.name}"
		inputmode="text"
		value={text(typed(row.id, column))}
	/>
{/snippet}

<p class="text-muted text-sm">
	Dépliez un groupe pour saisir un budget. Les dépenses se saisissent avec un signe moins.
</p>

{#if mounted.current}
	<div>
		<button type="button" class={button} onclick={toggleAll}>
			{allOpen ? 'Tout replier' : 'Tout déplier'}
		</button>
	</div>
{/if}

<!-- Focusable so keyboard users can scroll the wide table -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="relative overflow-x-auto" role="region" aria-label="Compte de résultat" tabindex="0">
	<table
		class={[
			'w-full text-right text-sm [&_td]:px-2 [&_th]:px-2',
			// The first cell of a body row is a header, so columns start at the second child
			'[&_tbody_td:nth-child(2)]:bg-slate-100/70 [&_tbody_td:nth-child(3)]:bg-slate-100/70',
			'[&_tbody_td:nth-child(3)]:text-muted [&_tbody_td:nth-child(6)]:bg-amber-50',
			'[&_tbody_td:nth-child(6)]:font-semibold [&_tbody_td:nth-child(4)]:border-l-2',
			'[&_tbody_td:nth-child(4)]:border-primary [&_tbody_td:nth-child(8)]:border-l-2',
			'[&_tbody_td:nth-child(8)]:border-dashed [&_tbody_td:nth-child(8)]:border-slate-400'
		]}
	>
		<caption class="sr-only">Compte de résultat prévisionnel {year}</caption>
		<thead>
			<tr class="[&>th]:py-1.5">
				<td></td>
				<th scope="colgroup" colspan="2" class="bg-slate-100 text-center">
					{year - 1}, année passée
				</th>
				<th
					scope="colgroup"
					colspan="4"
					class="border-primary bg-primary-soft border-l-2 text-center"
				>
					{year}, année affichée
				</th>
				<th scope="colgroup" class="border-l-2 border-dashed border-slate-400 text-center">
					{year + 1}, à préparer
				</th>
			</tr>
			<tr class="border-line text-muted border-b [&>th]:py-2">
				<th scope="col" class="text-left">En euros</th>
				{#each headers as header, index (index)}
					<th scope="col" class={header.tone}>{header.label}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each blocks as block, index (index)}
				{#if block.kind === 'groups'}
					{#each block.groups as group (group.role)}
						<tr class="font-medium [&>*]:pt-3">
							<th scope="rowgroup" class="sticky left-0 bg-white text-left">
								{#if mounted.current}
									<button
										type="button"
										class="flex cursor-pointer items-center gap-2 text-left font-medium"
										aria-expanded={expanded.has(group.role)}
										onclick={() => toggle(group.role)}
									>
										<span aria-hidden="true">{expanded.has(group.role) ? '▾' : '▸'}</span>
										{group.label}
									</button>
								{:else}
									{group.label}
								{/if}
							</th>
							{#each shown as column (column)}
								<td><Money cents={group.values[column]} /></td>
							{/each}
							<td>{@render gap(group.values.forecast - group.values.budget)}</td>
							<td><Money cents={group.values.next} /></td>
						</tr>
						{#each group.rows as row (row.id)}
							<tr
								class="border-line text-muted border-b [&>*]:py-1"
								hidden={mounted.current && !expanded.has(group.role)}
							>
								<th scope="row" class="sticky left-0 bg-white pl-5! text-left font-normal">
									{#if row.id}
										<a href="/budget/postes/{row.id}?annee={year}">{row.name}</a>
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
										{@render gap(row.forecast - row.budget)}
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
						<th scope="row" class="bg-primary-soft sticky left-0 text-left">
							{block.label}
							<span class="text-muted block max-w-64 text-xs font-normal">{block.help}</span>
						</th>
						{#each shown as column (column)}
							<td><Money cents={block.values[column]} /></td>
						{/each}
						<td>{@render gap(block.values.forecast - block.values.budget)}</td>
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
					<th scope="row" class="sticky left-0 bg-white text-left">{label}</th>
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
