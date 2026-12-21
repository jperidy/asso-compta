<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Séparer le lot" />

<Card>
	<p>
		« {item.name} » compte {item.quantity} articles sur une seule fiche. Chacun aura la sienne, numérotée
		de 1 à {item.quantity}, avec le même classement, le même état et le même emplacement.
	</p>
	<p>
		La fiche actuelle devient le n° 1 et garde son journal, ses documents et son numéro
		d’identification. Chaque valeur d’achat qu’elle portait est partagée à parts égales entre les {item.quantity}
		fiches. Les numéros de série sont à renseigner fiche par fiche.
	</p>
	<Form>
		<div class={actions}>
			<Button>Séparer en {item.quantity} fiches</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
