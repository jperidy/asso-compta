<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const count = $derived(data.count);
	const write = $derived(access.write);
</script>

<PageHeader back={['/caisse', 'Espèces et chèques']} title="Comptage du {formatDate(count.date)}" />

<Card>
	<p>
		Selon les mouvements : <Money cents={count.expectedCents} />. Compté :
		<Money cents={count.countedCents} />.
	</p>
	{#if count.cancelledAt}
		<p>Ce comptage est annulé : son écart a été contre-passé.</p>
	{:else if count.gapCents}
		<p class="font-medium">
			Écart de <Money cents={count.gapCents} />, enregistré {count.gapCents > 0
				? 'en produit'
				: 'en charge'} divers de gestion.
		</p>
	{:else}
		<p>Aucun écart.</p>
	{/if}
	<p>
		<a href="/caisse/comptage/{count.id}/proces-verbal">Voir le procès-verbal d’arrêté de caisse</a>
	</p>
	{#if write && !count.cancelledAt && count.gapCents}
		<Form action="?/explain">
			<Field
				label="Explication de l’écart"
				name="note"
				multiline
				value={count.note}
				placeholder="Ex. monnaie rendue en trop à la buvette le samedi"
				hint="Conservée avec le comptage pour justifier l’écart"
			/>
			<div><Button>Enregistrer l’explication</Button></div>
		</Form>
	{:else if count.note}
		<p>Explication : {count.note}</p>
	{/if}
	{#if write && !count.cancelledAt}
		<Confirm
			action="?/cancel"
			label="Annuler ce comptage"
			explanation="L’écart enregistré est contre-passé ; vous pouvez recompter ensuite."
		/>
	{/if}
</Card>
