<script lang="ts">
	import { units } from '#lib/domain/labels';
	import { toDecimalString } from '#lib/domain/money';
	import Field from './ui/Field.svelte';
	import FileDrop from './ui/FileDrop.svelte';

	interface Props {
		product?: {
			name: string;
			unit: string;
			unitPriceCents: number;
			active: boolean;
			atCounter: boolean;
			photoId: number | null;
		};
	}

	let { product }: Props = $props();
</script>

<div class="grid items-start gap-4 sm:grid-cols-3">
	<div class="sm:col-span-3">
		<Field
			label="Nom du produit"
			name="name"
			placeholder="Ex. Glace à la vanille"
			value={product?.name}
			required
		/>
	</div>
	<Field
		label="Prix de vente (€)"
		name="unitPrice"
		format="decimal"
		value={product ? toDecimalString(product.unitPriceCents) : ''}
		required
	/>
	<Field
		label="Vendu par"
		name="unit"
		options={units.map((unit): [string, string] => [unit, unit])}
		value={product?.unit ?? 'pièce'}
	/>
</div>

{#if product?.photoId}
	<img
		src="/pieces/{product.photoId}"
		alt="Image actuelle : {product.name}"
		class="size-40 rounded-xl object-cover"
	/>
{/if}
<FileDrop
	label={product?.photoId ? 'Nouvelle image' : 'Image'}
	name="photo"
	accept="image/jpeg,image/png,image/webp"
	hint="Elle aide à reconnaître l’article à la caisse. JPEG, PNG ou WebP"
	camera
	shrink={800}
/>

<label class="flex min-h-11 items-center gap-2">
	<input type="checkbox" name="atCounter" checked={product?.atCounter ?? true} class="size-5" />
	En vente à la caisse
</label>
<label class="flex min-h-11 items-center gap-2">
	<input type="checkbox" name="active" checked={product?.active ?? false} class="size-5" />
	Proposé aussi dans les devis
</label>
