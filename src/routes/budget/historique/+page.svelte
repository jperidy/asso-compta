<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
</script>

<PageHeader
	title="Années passées"
	description="Les charges et produits des années tenues hors de l’application, pour comparer et prévoir. Ils n’entrent pas dans la comptabilité."
	back={['/budget', 'Budget']}
>
	{#if data.admin}
		<Button href="/budget/historique/importer">Reprendre une année</Button>
	{/if}
</PageHeader>

<Card>
	{#if data.years.length}
		<!-- Focusable so that the keyboard can scroll it on a small screen -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="relative overflow-x-auto" role="region" aria-label="Années reprises" tabindex="0">
			<table class="w-full max-w-3xl">
				<caption class="sr-only">Années passées reprises</caption>
				<thead>
					<tr class="border-line border-b">
						<th scope="col" class="text-left">Année</th>
						<th scope="col" class="px-2 text-right">Produits</th>
						<th scope="col" class="px-2 text-right">Charges</th>
						<th scope="col" class="px-2 text-right">Résultat</th>
						<th scope="col" class="px-2 text-left">Détail</th>
						{#if data.admin}<th scope="col"><span class="sr-only">Actions</span></th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each data.years as row (row.year)}
						<tr class="border-line border-b">
							<th scope="row" class="py-2 text-left">{row.year}</th>
							<td class="px-2 text-right whitespace-nowrap tabular-nums">
								{formatEuros(row.productsCents)}
							</td>
							<td class="px-2 text-right whitespace-nowrap tabular-nums">
								{formatEuros(row.expensesCents)}
							</td>
							<td class="px-2 text-right whitespace-nowrap tabular-nums">
								{formatEuros(row.resultCents)}
							</td>
							<td class="px-2">{row.dated ? 'Écritures datées' : 'Totaux de l’année'}</td>
							{#if data.admin}
								<td class="py-1">
									<Confirm
										label="Retirer"
										context={String(row.year)}
										explanation="Les montants repris de {row.year} disparaissent du budget. La comptabilité ne change pas."
										action="?/delete"
									>
										<input type="hidden" name="year" value={row.year} />
									</Confirm>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p>Aucune année reprise.</p>
	{/if}
</Card>
