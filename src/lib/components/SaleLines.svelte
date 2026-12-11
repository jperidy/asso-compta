<script lang="ts" module>
	export interface LineFields {
		designation: string;
		quantity: string;
		unit: string;
		unitPrice: string;
		axisValueId: string;
	}

	export const blankLine = (): LineFields => ({
		designation: '',
		quantity: '',
		unit: 'participant',
		unitPrice: '',
		axisValueId: ''
	});
</script>

<script lang="ts">
	import { units } from '#lib/domain/labels';
	import { restrict } from '#lib/domain/validation';
	import Button from './ui/Button.svelte';
	import { button, fullControl } from './ui/styles';

	interface Props {
		lines: LineFields[];
		/** Offers to keep a line in the product catalogue; the form must handle ?/keep */
		keepable?: boolean;
		axis?: { label: string; values: { id: number; name: string }[] } | null;
	}

	let { lines = $bindable(), keepable = false, axis = null }: Props = $props();
</script>

{#each lines as line, index (line)}
	<fieldset class="border-line grid gap-3 border-b pb-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
		<legend class="sr-only">Ligne {index + 1}</legend>
		<label class="flex flex-col sm:col-span-4">
			<span class="text-sm font-medium">Désignation</span>
			<input class={fullControl} name="designation" bind:value={line.designation} />
		</label>
		<label class="flex flex-col">
			<span>Quantité</span>
			<input
				class={fullControl}
				name="quantity"
				inputmode="decimal"
				{@attach restrict('decimal')}
				bind:value={line.quantity}
			/>
		</label>
		<label class="flex flex-col">
			<span>Unité</span>
			<select class={fullControl} name="unit" bind:value={line.unit}>
				{#each units as unit (unit)}<option>{unit}</option>{/each}
			</select>
		</label>
		<label class="flex flex-col">
			<span>Prix unitaire (€)</span>
			<input
				class={fullControl}
				name="unitPrice"
				inputmode="decimal"
				{@attach restrict('signed')}
				bind:value={line.unitPrice}
			/>
		</label>
		{#if axis}
			<label class="flex flex-col sm:col-span-3">
				<span>{axis.label}</span>
				<select class={fullControl} name="lineAxis" bind:value={line.axisValueId}>
					<option value="">Aucune</option>
					{#each axis.values as value (value.id)}<option value={String(value.id)}>
							{value.name}
						</option>{/each}
				</select>
			</label>
		{/if}
		<div class="flex flex-wrap items-end gap-2">
			{#if keepable}
				<button
					class={button}
					formaction="?/keep"
					name="keep"
					value={index}
					aria-label="Garder comme produit : ligne {index + 1}"
				>
					Garder comme produit
				</button>
			{/if}
			<button
				type="button"
				class={button}
				aria-label="Retirer la ligne {index + 1}"
				onclick={() => lines.splice(index, 1)}
			>
				Retirer
			</button>
		</div>
	</fieldset>
{/each}
<div>
	<Button type="button" variant="secondary" onclick={() => lines.push(blankLine())}>
		Ajouter une ligne
	</Button>
</div>
