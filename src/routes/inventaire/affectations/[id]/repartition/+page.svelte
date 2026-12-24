<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { toDecimalString } from '#lib/domain/money';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const row = $derived(data.allocation);
	const back = $derived(origin() ?? `/inventaire/affectations/${row.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Coût rattaché']}
	title="Ajuster la répartition"
	description="{row.category} - {row.purchase?.label ?? row.transaction?.label}"
/>

<Card>
	<p>
		Montant à répartir : <strong><Money cents={row.amountCents} /></strong>. Les parts doivent faire
		ce total.
		{#if row.targetKind === 'SELECTION'}
			Une part à 0 retire le matériel du rattachement.
		{/if}
	</p>
	<Form>
		{#key row.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				{#each row.shares as share (share.equipmentId)}
					<Field
						label="{share.name} (€)"
						name="part-{share.equipmentId}"
						format="decimal"
						value={toDecimalString(share.amountCents)}
						required
					/>
				{/each}
			</div>
		{/key}
		<div class={actions}>
			<Button>Enregistrer la répartition</Button>
			<Button
				href={carry(`/inventaire/affectations/${row.id}/repartition/ajouter`)}
				variant="secondary"
			>
				Ajouter du matériel
			</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
