<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { groupPeriods } from '#lib/domain/school-holidays';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const rows = $derived(groupPeriods(data.periods));
</script>

<PageHeader
	title="Vacances scolaires"
	description="Affichées dans les agendas d’Équipe et au choix de la date d’un événement, pour les zones A, B et C."
/>

<Card title="Mise à jour">
	{#if data.status.off}
		<p>La lecture du calendrier est coupée sur ce serveur (SCHOOL_CALENDAR_URL).</p>
	{:else}
		<p>
			{data.status.day
				? `Dernière lecture le ${formatDate(data.status.day)}. L’application relit le calendrier chaque mois.`
				: 'Le calendrier n’a pas encore été lu.'}
		</p>
		{#if data.status.error}
			<p class="text-red-800">Dernier essai en échec, le {data.status.error}</p>
		{/if}
		<Form><Button variant="secondary">Lire le calendrier maintenant</Button></Form>
	{/if}
	<p class="text-muted text-sm">
		Source : ministère de l’Éducation nationale, data.education.gouv.fr, Licence Ouverte 2.0. Seules
		des dates sont lues ; rien de l’association n’est envoyé.
	</p>
</Card>

<Card title="Dates connues">
	<DataTable
		caption="Vacances scolaires à venir"
		columns={['Vacances', 'Zones', 'Du', 'Au']}
		{rows}
		empty="Aucune date pour le moment."
	>
		{#snippet cells(one)}
			<td>{one.label}</td>
			<td>{one.zones.replace(/^zones? /, '')}</td>
			<td>{formatDate(one.startDate)}</td>
			<td>{formatDate(one.endDate)}</td>
		{/snippet}
	</DataTable>
</Card>
