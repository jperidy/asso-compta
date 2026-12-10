<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();

	const choices = $derived(data.options.map((d) => [d, formatDate(d)] as [string, string]));
</script>

<PageHeader title="Verrouillage des périodes" />

<Card
	title="Figer ce qui est contrôlé"
	description="Une fois un mois vérifié, verrouillez-le : plus rien ne s’y crée, ne s’y modifie, ne s’y annule et ne s’y rapproche. Les mois suivants restent ouverts."
>
	<p>
		État :
		{#if data.current}
			<Badge tone="info" text="Verrouillé jusqu’au {formatDate(data.current)}" />
		{:else}
			<Badge tone="neutral" text="Aucun verrou" />
		{/if}
	</p>
	<Form action="?/lock">
		<Field
			label="Verrouiller jusqu’à la fin du mois du"
			name="date"
			options={choices}
			value={data.current}
			required
		/>
		<div><Button>Verrouiller</Button></div>
	</Form>
</Card>

{#if data.current}
	<Card
		title="Déverrouiller"
		description="Réservé aux corrections : le motif est conservé dans l’historique."
	>
		<Form action="?/unlock">
			<Field label="Motif" name="reason" required />
			<div><Button variant="secondary">Retirer le verrou</Button></div>
		</Form>
	</Card>
{/if}

{#if data.activity.length}
	<Card title="Historique du verrou">
		<ul class="flex flex-col gap-2 text-sm">
			{#each data.activity as row (row.id)}
				<li>
					<span class="text-muted">{row.at.toLocaleString('fr-FR')}</span>
					· {row.userName} · {row.action === 'LOCK' ? 'Verrouillage' : 'Déverrouillage'} : {row.detail}
				</li>
			{/each}
		</ul>
	</Card>
{/if}
