<script lang="ts">
	import Field from './ui/Field.svelte';
	import { equipmentStates } from '#lib/domain/inventory';

	interface Props {
		item?: {
			name: string;
			family: string;
			quantity: number;
			state: string;
			serialNumber: string;
			location: string;
			acquisitionDate: string;
			dueDate: string;
			notes: string;
		};
		families: string[];
		name?: string;
		date?: string;
	}

	let { item, families, name = '', date = '' }: Props = $props();
	const uid = $props.id();
</script>

<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
	<Field label="Désignation" name="name" value={item?.name ?? name} required maxlength={450} />
	<Field
		label="Famille"
		name="family"
		value={item?.family ?? ''}
		list="{uid}-families"
		hint="Ex. Optimist, moteurs, remorques"
	/>
	<Field
		label="État"
		name="state"
		options={Object.entries(equipmentStates)}
		value={item?.state ?? 'IN_SERVICE'}
	/>
	{#if item}
		<Field
			label="Nombre d’articles suivis par cette fiche"
			name="quantity"
			format="integer"
			value={String(item.quantity)}
			hint="Plus de 1 pour un lot (gilets, radios…)"
		/>
	{/if}
	<Field
		label="Numéro de série ou immatriculation"
		name="serialNumber"
		value={item?.serialNumber}
	/>
	<Field label="Emplacement" name="location" value={item?.location} />
	<Field
		label="Date d’acquisition"
		name="acquisitionDate"
		type="date"
		value={item?.acquisitionDate ?? date}
	/>
	<Field
		label="Prochaine échéance"
		name="dueDate"
		type="date"
		value={item?.dueDate}
		hint="Contrôle à refaire ou date de péremption"
	/>
</div>
<datalist id="{uid}-families">
	{#each families as family (family)}<option value={family}></option>{/each}
</datalist>
<Field label="Observations" name="notes" multiline value={item?.notes} />
