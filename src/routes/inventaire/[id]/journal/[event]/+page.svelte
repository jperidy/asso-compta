<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import InvoiceLink from '#lib/components/InvoiceLink.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import { eventKinds, plannedKinds } from '#lib/domain/inventory';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const item = $derived(data.item);
	const base = $derived(`/inventaire/${item.id}`);
	const event = $derived(data.event);
	const planned = $derived(!!event?.planned);
	const back = $derived(origin() ?? `/inventaire/${item.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : item.name]}
	title={planned
		? 'Modifier la maintenance prévue'
		: event
			? 'Modifier une ligne du journal'
			: 'Ajouter au journal'}
	description={event
		? item.name
		: 'Ce qui a déjà été fait. Pour une intervention à venir, planifiez une maintenance.'}
/>

<Card>
	<Form action="?/save">
		{#key event?.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				<Field
					label={planned ? 'Date prévue' : 'Date'}
					name="date"
					type="date"
					value={event?.date ?? data.today}
					required
				/>
				<Field
					label="Nature"
					name="kind"
					options={Object.entries(planned ? plannedKinds : eventKinds)}
					value={event?.kind ?? 'REPAIR'}
				/>
				<Field
					label={planned ? 'Ce qu’il faudra faire' : 'Ce qui s’est passé'}
					name="label"
					placeholder="Ex. Révision annuelle"
					value={event?.label}
					required
					maxlength={450}
				/>
				{#if !planned}
					<Field
						label="Coût (€)"
						name="cost"
						format="decimal"
						value={event?.costCents ? toDecimalString(event.costCents) : ''}
					/>
				{/if}
			</div>
			{#if !event}
				<EquipmentPicker
					equipment={data.equipment}
					selected={[item.id]}
					legend="Matériel concerné"
					hint="Cette ligne concerne {item.name}. Vous pouvez ajouter d’autres matériels : le coût est alors partagé à parts égales entre eux, puis vous l’ajustez fiche par fiche (le total reste le même)."
				/>
			{/if}
			{#if !planned}<InvoiceLink invoice={data.invoice} />{/if}
			<Field
				label="Précisions"
				name="notes"
				placeholder="Ex. pièces changées, prestataire"
				multiline
				value={event?.notes}
			/>
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			{#if !planned}
				<Button name="next" value="search" variant="secondary">
					Enregistrer et chercher la facture
				</Button>
			{/if}
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if event?.shareGroup}
		<p>
			Ce coût est réparti entre plusieurs fiches.
			<a href="{base}/journal/{event.id}/repartition">Modifier la répartition</a>
		</p>
	{/if}
	{#if event}
		<Confirm
			action="?/delete"
			label="Supprimer la ligne"
			explanation="Cette ligne sera effacée. L’état de la fiche ne change pas."
		/>
	{/if}
</Card>
