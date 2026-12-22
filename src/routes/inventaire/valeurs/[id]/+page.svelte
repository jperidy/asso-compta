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
	import { carry, origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const line = $derived(data.line);
	const invoice = $derived(data.invoice);
	const uid = $props.id();
	const invoiceLine = $derived(invoice?.lines?.find((each) => each.position === data.ligne));
	const fromPurchase = $derived(!line && !!invoice?.purchaseId);
</script>

{#snippet pick()}
	<EquipmentPicker equipment={data.equipment} selected={data.selected} groups={data.groups} />
	{#if !line && invoice?.purchaseId}
		<p>
			Vous ne le trouvez pas ?
			<a
				href={carry(
					`/inventaire/nouveau?depense=${invoice.purchaseId}${data.ligne ? `&ligne=${data.ligne}` : ''}`
				)}
			>
				Créer un équipement
			</a>
			(la valeur de cette ligne y est reprise).
		</p>
	{/if}
{/snippet}

<PageHeader
	back={origin()
		? [origin()!, originLabel(origin()!)]
		: data.back
			? [`/inventaire/${data.back}`, 'La fiche']
			: !line && invoice?.purchaseId
				? [`/depenses/${invoice.purchaseId}`, 'La dépense']
				: ['/inventaire/valeurs', 'Valeurs']}
	title={line ? line.label : invoice?.purchaseId ? 'Rattacher au matériel' : 'Nouvelle valeur'}
/>

<Card>
	{#if fromPurchase && invoiceLine}
		<p>Ligne de la facture : <strong>{invoiceLine.label}</strong></p>
	{/if}
	<Form action="?/save">
		<input type="hidden" name="back" value={data.back ?? ''} />
		{#key line?.id}
			{#if fromPurchase}
				{@render pick()}
			{/if}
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
					label="Regroupement (facultatif)"
					name="family"
					hint="Une étiquette libre pour retrouver la valeur (Moteurs, Voiles…), surtout utile quand elle n’est rattachée à aucun équipement. Elle ne change pas la famille ni le parc des équipements."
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
			<InvoiceLink {invoice} pick={!line} />
			{#if data.ligne}<input type="hidden" name="ligne" value={data.ligne} />{/if}
			{#if !fromPurchase}
				{@render pick()}
			{/if}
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
			{#if !line && invoice?.purchaseId}
				<Button name="next" value="line" variant="secondary">
					Enregistrer et passer à la ligne suivante
				</Button>
			{/if}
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
