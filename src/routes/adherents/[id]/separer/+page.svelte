<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={[`/adherents/${data.id}`, data.name]} title="Séparer les deux fiches" />
<Card title="Ce n’est pas la même personne ?">
	<p>
		Les dépenses et les factures repartent avec une fiche à part, au nom de « {data.billingName} ». Rien
		n’est supprimé.
	</p>
	<Confirm
		label="Séparer les deux fiches"
		explanation="La fiche de {data.name} ne montrera plus ces dépenses et factures."
		action="?/separate"
	/>
</Card>
