<script lang="ts">
	import { units } from '#lib/domain/labels';
	import { toDecimalString } from '#lib/domain/money';
	import Field from './ui/Field.svelte';

	let {
		product
	}: { product?: { name: string; unit: string; unitPriceCents: number; active: boolean } } =
		$props();
</script>

<div class="grid items-start gap-4 sm:grid-cols-3">
	<div class="sm:col-span-3">
		<Field
			label="Nom du produit"
			name="name"
			placeholder="Ex. Location de kayak"
			value={product?.name}
			hint="C’est la désignation qui figurera sur le devis"
			required
		/>
	</div>
	<Field
		label="Unité"
		name="unit"
		options={units.map((unit): [string, string] => [unit, unit])}
		value={product?.unit ?? 'participant'}
	/>
	<Field
		label="Prix unitaire (€)"
		name="unitPrice"
		format="decimal"
		value={product ? toDecimalString(product.unitPriceCents) : ''}
		required
	/>
</div>
{#if product}
	<label class="flex items-center gap-2">
		<input type="checkbox" name="active" checked={product.active} class="size-5" />
		Proposé lors de la rédaction d’un devis
	</label>
{/if}
