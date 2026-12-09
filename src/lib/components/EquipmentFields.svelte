<script lang="ts">
	import Field from './ui/Field.svelte';
	import { classKey, equipmentStates } from '#lib/domain/inventory';

	interface Props {
		item?: {
			name: string;
			categoryId: number | null;
			fleetId: number | null;
			quantity: number;
			state: string;
			serialNumber: string;
			location: string;
			acquisitionDate: string;
			dueDate: string;
			notes: string;
		};
		classes: [string, string][];
		/** Set when the record is part of an object, whose classification it follows */
		object?: { name: string } | null;
		name?: string;
		date?: string;
	}

	let { item, classes, object, name = '', date = '' }: Props = $props();
</script>

<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
	<Field
		label="Désignation"
		name="name"
		placeholder="Ex. Voilier Optimist n° 12"
		value={item?.name ?? name}
		required
		maxlength={450}
	/>
	{#if !object}
		<Field
			label="Catégorie ou flotte"
			name="classement"
			options={classes}
			value={item ? classKey(item) : ''}
		>
			<a href="/inventaire/classement" class="text-sm">Gérer les catégories et flottes</a>
		</Field>
	{/if}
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
<Field
	label="Observations"
	name="notes"
	placeholder="Ex. état, particularités"
	multiline
	value={item?.notes}
/>
