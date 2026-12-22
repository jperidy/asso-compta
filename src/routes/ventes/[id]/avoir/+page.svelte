<script lang="ts">
	import { carry } from '#lib/components/origin';
	import ConfirmPage from '#lib/components/ConfirmPage.svelte';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
</script>

<ConfirmPage
	back={[carry(`/ventes/${data.id}`), `Facture ${data.title}`]}
	title="Annuler la facture par un avoir"
	subject="{data.title} - {data.client} - {formatEuros(data.totalCents)}"
	consequences={[
		'Un avoir du même montant est créé et reçoit son propre numéro.',
		'La facture reste dans la numérotation et les écritures : rien n’est effacé.',
		'Cette opération ne peut pas être défaite ; pour facturer à nouveau, créez une nouvelle facture.'
	]}
	confirm="Émettre l’avoir"
/>
