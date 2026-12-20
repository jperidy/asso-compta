<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import { here } from '#lib/components/origin';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { buttonShape } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import { withOrigin } from '#lib/domain/navigation';

	let { data } = $props();
	const editable = $derived(access.write && data.current);
	const sign = (product: boolean) => (product ? 1 : -1);
	const groups = $derived([
		{ title: 'Produits', rows: data.rows.filter((row) => row.product) },
		{ title: 'Charges', rows: data.rows.filter((row) => !row.product) }
	]);
	const index = (key: string) => data.rows.findIndex((row) => row.key === key);
	// Coming back from the detail lands on the same line, even without JavaScript
	const detail = (key: string) =>
		withOrigin(
			`/budget/reste?annee=${data.year}&poste=${encodeURIComponent(key)}`,
			`${here()}#poste-${index(key)}`
		);
</script>

<PageHeader
	title="Reste prévu {data.year}"
	description="Ce qui doit encore être comptabilisé d’ici le 31 décembre {data.year}, poste par poste. Le réalisé est celui de la comptabilité au {formatDate(
		data.asOf
	)}."
/>

{#each groups as group (group.title)}
	{#if group.rows.length}
		<Card title={group.title}>
			<div class="overflow-x-auto">
				<table class="w-full">
					<caption class="sr-only">{group.title} : reste prévu par poste</caption>
					<thead>
						<tr class="text-muted text-left text-sm">
							<th scope="col" class="py-2 pr-4">Poste</th>
							<th scope="col" class="py-2 pr-4 text-right">Réalisé</th>
							<th scope="col" class="py-2 pr-4 text-right">Proposé</th>
							<th scope="col" class="py-2 text-right">Reste prévu retenu</th>
						</tr>
					</thead>
					<tbody>
						{#each group.rows as row (row.key)}
							<tr id="poste-{index(row.key)}" class="border-line scroll-mt-40 border-t">
								<th scope="row" class="py-2 pr-4 text-left font-medium">
									{row.name}
									{#if row.corrected}<span class="text-muted text-sm">(corrigé)</span>{/if}
								</th>
								<td class="py-2 pr-4 text-right tabular-nums">
									<Money cents={row.actualCents * sign(row.product) || 0} />
								</td>
								<td class="py-2 pr-4 text-right tabular-nums">
									<Money cents={row.proposedCents * sign(row.product) || 0} />
								</td>
								<td class="py-2 text-right">
									{#if editable}
										<a
											href={detail(row.key)}
											class="{buttonShape} text-primary-dark hover:border-primary hover:bg-primary-soft min-w-32 justify-end border-slate-300 bg-white tabular-nums"
											aria-label="{formatEuros(
												row.remainingCents * sign(row.product) || 0
											)}, reste prévu retenu : {row.name}, voir le calcul et le corriger"
										>
											<Money cents={row.remainingCents * sign(row.product) || 0} />
										</a>
									{:else}
										<Money cents={row.remainingCents * sign(row.product) || 0} />
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}
{/each}
{#if editable}
	<p class="text-muted text-sm">
		Touchez le montant d’un poste pour voir comment le reste proposé est calculé et le corriger.
		Pour un poste corrigé, le détail permet de reprendre le calcul proposé.
	</p>
{/if}
