<script lang="ts">
	import { carry } from '#lib/components/origin';
	import ConfirmPage from '#lib/components/ConfirmPage.svelte';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();
</script>

<ConfirmPage
	back={[carry(`/depenses/${data.id}`), `Dépense ${data.number}`]}
	title="Annuler la dépense"
	subject="{data.number} - {data.label} - {formatEuros(data.amountCents)}"
	consequences={[
		'La dépense reste visible, marquée comme annulée.',
		'Ses écritures sont contre-passées : le compte de charges et la dette redeviennent comme avant.',
		'Une dépense annulée ne se rétablit pas ; pour la retrouver, saisissez-la de nouveau.'
	]}
	confirm="Annuler la dépense"
/>
