<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const event = $derived(data.event);
	const back = $derived(origin() ?? `/inventaire/${event.equipmentId}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Matériel']}
	title="Répartir le coût"
	description="{event.label} : ce que chaque fiche prend du coût."
/>

<Card>
	<p>
		Coût à répartir : <strong><Money cents={data.totalCents} /></strong>. Les montants doivent faire
		ce total.
	</p>
	<Form>
		{#key event.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				{#each data.parts as part (part.eventId)}
					<Field
						label="{part.name} ({part.reference}) (€)"
						name="part-{part.eventId}"
						format="decimal"
						value={toDecimalString(part.cents)}
						required
					/>
				{/each}
			</div>
		{/key}
		<div class={actions}>
			<Button>Enregistrer la répartition</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
