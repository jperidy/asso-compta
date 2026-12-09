<script lang="ts">
	import InvoiceLink from '#lib/components/InvoiceLink.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { eventKinds } from '#lib/domain/inventory';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const item = $derived(data.item);
	const event = $derived(data.event);
</script>

<PageHeader
	back={[`/inventaire/${item.id}`, item.name]}
	title={event ? 'Modifier une ligne du journal' : 'Ajouter au journal'}
/>

<Card>
	<Form action="?/save">
		{#key event?.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				<Field label="Date" name="date" type="date" value={event?.date ?? data.today} required />
				<Field
					label="Nature"
					name="kind"
					options={Object.entries(eventKinds)}
					value={event?.kind ?? 'REPAIR'}
				/>
				<Field
					label="Ce qui s’est passé"
					name="label"
					placeholder="Ex. Révision annuelle"
					value={event?.label}
					required
					maxlength={450}
				/>
				<Field
					label="Coût (€)"
					name="cost"
					format="decimal"
					value={event?.costCents ? toDecimalString(event.costCents) : ''}
				/>
			</div>
			<InvoiceLink invoice={data.invoice} />
			<Field
				label="Précisions"
				name="notes"
				placeholder="Ex. pièces changées, prestataire"
				multiline
				value={event?.notes}
			/>
		{/key}
		<div class="flex flex-wrap gap-2">
			<Button>Enregistrer</Button>
			<Button name="next" value="search" variant="secondary">
				Enregistrer et chercher la facture
			</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if event}
		<Confirm
			action="?/delete"
			label="Supprimer la ligne"
			explanation="Cette ligne sera effacée. L’état de la fiche ne change pas."
		/>
	{/if}
</Card>
