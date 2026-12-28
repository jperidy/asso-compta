<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import {
		contractKinds,
		formatDays,
		formatDuration,
		type ContractKind
	} from '#lib/domain/worktime';

	let { data } = $props();
	const columns = $derived([
		'Personne',
		'Situation',
		'Congés restants',
		...(data.volunteers ? ['Actions en cours'] : [])
	]);
</script>

<PageHeader
	title="Personnes"
	description="La fiche de chacun : contrat, congés, compte. Les heures sont dans « Temps de travail »."
>
	<Button href="/temps/personnes/nouveau">Ajouter avec un contrat</Button>
	{#if data.volunteers}
		<Button href="/actions/personnes/nouvelle" variant="secondary">Ajouter un bénévole</Button>
	{/if}
</PageHeader>

<Card>
	{#if data.rows.length}
		<DataTable caption="Personnes de l’équipe" {columns} rows={data.rows}>
			{#snippet cells(row)}
				<td class="font-medium">
					<a href={row.href}>{row.name}</a>
					{#if !row.active}<Badge text="N’est plus dans l’équipe" />{/if}
				</td>
				<td>
					{#if row.contract}
						{contractKinds[row.contract.kind as ContractKind]},
						{formatDuration(row.contract.weeklyMinutes)} par semaine
						<span class="text-muted block text-sm">
							{row.contract.endDate
								? `Du ${formatDate(row.contract.startDate)} au ${formatDate(row.contract.endDate)}`
								: `Depuis le ${formatDate(row.contract.startDate)}`}
						</span>
						{#if row.contract.endDate && row.contract.endDate < data.today}
							<Badge tone="warning" text="Contrat terminé" />
						{/if}
					{:else}
						{row.situation}
					{/if}
				</td>
				<td class={row.leaveLeft !== null && row.leaveLeft < 0 ? 'text-red-800' : ''}>
					{row.leaveLeft === null ? 'Sans objet' : formatDays(row.leaveLeft)}
				</td>
				{#if data.volunteers}<td>{row.actions ?? 0}</td>{/if}
			{/snippet}
		</DataTable>
	{:else}
		<p>Personne pour le moment.</p>
	{/if}
</Card>
