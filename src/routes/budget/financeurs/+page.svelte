<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Financeurs"
	description="Un financeur est reconnu par des mots du libellé bancaire, sans tenir compte des majuscules ni des accents. Le premier de la liste qui correspond l’emporte."
>
	{#if write}<Button href="/budget/financeurs/nouveau">Ajouter un financeur</Button>{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Financeurs"
		columns={['Nom', 'Mots du libellé', 'Action']}
		rows={data.funders}
		empty="Aucun financeur."
	>
		{#snippet cells(funder)}
			<td class="font-medium">{funder.name}</td>
			<td class="break-words">{funder.patterns}</td>
			<td>
				{#if write}
					<a href="/budget/financeurs/{funder.id}">
						Modifier<span class="sr-only"> : {funder.name}</span>
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>

{#if data.unknown.length}
	<Card
		title="Subventions non identifiées ({data.unknown.length})"
		description="Repérez dans ces libellés un mot propre à chaque financeur."
	>
		<ul class="divide-line divide-y text-sm">
			{#each data.unknown.slice(0, 50) as subsidy, index (index)}
				<li class="flex flex-wrap justify-between gap-2 py-1.5">
					<span class="min-w-0 break-words">{formatDate(subsidy.date)} {subsidy.label}</span>
					<span class="whitespace-nowrap tabular-nums">{formatEuros(subsidy.amountCents)}</span>
				</li>
			{/each}
		</ul>
	</Card>
{/if}
