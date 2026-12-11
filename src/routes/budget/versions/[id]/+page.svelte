<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const version = $derived(data.version);
</script>

<PageHeader
	back={['/budget/versions', 'Versions']}
	title="{version.name} - budget {version.year}"
	description="Validé le {formatDate(version.validatedOn)}{version.body
		? ` par ${version.body}`
		: ''}."
/>

<Card title="Hypothèses de cette version">
	{#if data.variables.length}
		<ul class="list-disc pl-5">
			{#each data.variables as variable (variable.name)}
				<li>{variable.name} : {toDecimalString(variable.valueHundredths)} {variable.unit}</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune hypothèse n’était saisie.</p>
	{/if}
</Card>

<Card
	title="Depuis cette version"
	description="Total figé : {version.year}. Les postes dont le montant prévu a changé depuis sont listés ici."
>
	<p>Total des montants figés : <Money cents={data.total} /></p>
	<DataTable
		caption="Changements depuis la version"
		columns={['Poste', 'Figé', 'Aujourd’hui', 'Écart']}
		rows={data.changes}
		empty="Aucun changement : le budget est identique à cette version."
	>
		{#snippet cells(change)}
			<td class="font-medium">{change.name}</td>
			<td><Money cents={change.frozenCents} /></td>
			<td><Money cents={change.currentCents} /></td>
			<td><Money cents={change.deltaCents} /></td>
		{/snippet}
	</DataTable>
</Card>
