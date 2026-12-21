<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import AssetFields from '#lib/components/AssetFields.svelte';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import InvoiceLink from '#lib/components/InvoiceLink.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const line = $derived(data.line);
	const invoice = $derived(data.invoice);
	const uid = $props.id();
</script>

<PageHeader
	back={data.back
		? [`/inventaire/${data.back}`, 'La fiche']
		: !line && invoice?.purchaseId
			? [`/depenses/${invoice.purchaseId}`, 'La dépense']
			: ['/inventaire/valeurs', 'Valeurs']}
	title={line ? line.label : 'Nouvelle valeur'}
/>

<Card>
	<Form action="?/save">
		<input type="hidden" name="back" value={data.back ?? ''} />
		{#key line?.id}
			<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
				<Field
					label="Libellé"
					name="label"
					placeholder="Ex. Moteur hors-bord"
					value={line?.label ?? invoice?.label}
					required
					maxlength={450}
				/>
				<Field
					label="Date de mise en service"
					name="date"
					type="date"
					value={line?.date ?? invoice?.date}
					hint="Point de départ de l’amortissement"
				/>
				<Field
					label="Catégorie"
					name="family"
					placeholder="Ex. Moteurs"
					value={line?.family ?? data.family}
					list="{uid}-families"
				/>
			</div>
			<datalist id="{uid}-families">
				{#each data.families as family (family)}<option value={family}></option>{/each}
			</datalist>
			<AssetFields
				line={line ?? undefined}
				accounts={data.accounts}
				usualAccounts={data.usualAccounts}
				investments={data.investments}
				{invoice}
				required
			/>
			<InvoiceLink {invoice} />
			<EquipmentPicker equipment={data.equipment} selected={data.selected} />
			<Field
				label="Observations"
				name="notes"
				placeholder="Ex. état, particularités"
				multiline
				value={line?.notes}
			/>
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button name="next" value="search" variant="secondary">
				Enregistrer et chercher la facture
			</Button>
		</div>
	</Form>
	{#if line && line.shares.length > 1}
		<p>
			Cette valeur couvre {line.shares.length} fiches.
			<a href="/inventaire/valeurs/{line.id}/repartition">Modifier la répartition</a>
		</p>
	{/if}
	{#if line}
		<Confirm
			action="?/delete"
			label="Supprimer la valeur"
			explanation="Les fiches et les dépenses restent ; seule cette valeur disparaît de l’inventaire."
		>
			<input type="hidden" name="back" value={data.back ?? ''} />
		</Confirm>
	{/if}
</Card>
