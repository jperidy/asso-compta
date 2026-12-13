<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDuration, formatGap } from '#lib/domain/worktime';

	let { data, form } = $props();
	const proposal = $derived(data.proposal);
	const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });
</script>

<PageHeader
	back={[`/temps/${proposal.employee.id}?annee=${data.year}`, proposal.employee.name]}
	title="Ajuster le reste de l’année"
	description="Les journées à venir sont allongées ou raccourcies dans la même proportion, pour finir au forfait. Le passé et les congés ne bougent pas."
/>

<Card>
	<ul>
		<li>Forfait de l’année : <strong>{formatDuration(proposal.annualMinutes)}</strong></li>
		{#if proposal.overtimeMinutes}
			<li>
				Heures supplémentaires déclarées : <strong>
					{formatDuration(proposal.overtimeMinutes)}
				</strong>
			</li>
		{/if}
		<li>Déjà fait ou acquis : <strong>{formatDuration(proposal.fixedMinutes)}</strong></li>
		<li>
			Encore prévu : <strong>{formatDuration(proposal.currentMinutes)}</strong>, à ramener à
			<strong>{formatDuration(proposal.proposedMinutes)}</strong>
		</li>
	</ul>
</Card>

{#if data.open}
	<Card title="Mois par mois">
		<DataTable
			caption="Effet de l’ajustement"
			columns={['Mois', 'Prévu aujourd’hui', 'Après ajustement', 'Différence']}
			rows={proposal.months}
		>
			{#snippet cells(row)}
				<td class="font-medium">{month.format(new Date(`${row.month}-01`))}</td>
				<td>{formatDuration(row.before)}</td>
				<td>{formatDuration(row.after)}</td>
				<td>{formatGap(row.after - row.before)}</td>
			{/snippet}
		</DataTable>
		<Form>
			{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
			<input type="hidden" name="year" value={data.year} />
			<div><Button>Appliquer au prévisionnel</Button></div>
		</Form>
	</Card>
{:else}
	<Card><p>Il ne reste aucune journée prévue à ajuster en {data.year}.</p></Card>
{/if}
