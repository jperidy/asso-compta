<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Audiences">
	{#if access.write}<Button href="/communication/audiences/nouvelle">Nouvelle audience</Button>{/if}
</PageHeader>

<Card
	description="Une audience est une règle qui désigne des personnes ; elle se recalcule à chaque envoi. Les audiences prédéfinies suivent l’année en cours."
>
	<DataTable
		caption="Audiences"
		columns={['Nom', 'Règle', 'Adresses', '']}
		rows={data.audiences}
		empty="Aucune audience."
	>
		{#snippet cells(a)}
			<td>
				{#if a.predefined}{a.name} <Badge text="Prédéfinie" />{:else}<a
						href="/communication/audiences/{a.id}/modifier"
					>
						{a.name}
					</a>{/if}
			</td>
			<td>{a.summary}</td>
			<td>{a.count}</td>
			<td>
				{#if access.write && !a.predefined}
					<Confirm
						label="Supprimer"
						context={a.name}
						explanation="L’audience disparaît ; les messages déjà envoyés ne changent pas."
						action="?/deleteAudience"
					>
						<input type="hidden" name="id" value={a.id} />
					</Confirm>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>

<PageHeader title="Groupes">
	{#if access.write}<Button href="/communication/groupes/nouveau">Nouveau groupe</Button>{/if}
</PageHeader>
<Card
	description="Un groupe est une liste de personnes choisies à la main (bureau, bénévoles…), utilisable comme critère d’une audience."
>
	<DataTable
		caption="Groupes"
		columns={['Nom', 'Membres', '']}
		rows={data.groups}
		empty="Aucun groupe."
	>
		{#snippet cells(g)}
			<td><a href="/communication/groupes/{g.id}/membres">{g.name}</a></td>
			<td>{g.members.length}</td>
			<td>
				{#if access.write}
					<Confirm
						label="Supprimer"
						context={g.name}
						explanation="Le groupe disparaît ; les personnes restent dans le registre."
						action="?/deleteGroup"
					>
						<input type="hidden" name="id" value={g.id} />
					</Confirm>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
