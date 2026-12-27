<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	title="Listes de diffusion"
	description="Des personnes choisies une par une : le bureau, le conseil d’administration, les bénévoles…"
>
	{#if access.write}<Button href="/communication/listes/nouvelle">Nouvelle liste</Button>{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Listes de diffusion"
		columns={['Nom', 'Membres', 'Adresses e-mail']}
		rows={data.lists}
		empty="Aucune liste pour le moment : « Nouvelle liste » en crée une en choisissant des contacts ou en collant des adresses."
	>
		{#snippet cells(list)}
			<td><a href="/communication/listes/{list.id}">{list.name}</a></td>
			<td>{list.members}</td>
			<td>{list.addresses}</td>
		{/snippet}
	</DataTable>
</Card>

<p class="text-muted text-sm">
	Pour écrire à tous ceux qui remplissent une condition (cotisation à jour, achat de l’année…),
	composez plutôt une <a href="/communication/audiences">audience</a> : elle se met à jour toute seule.
</p>
