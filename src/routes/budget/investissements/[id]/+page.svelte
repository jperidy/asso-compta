<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const item = $derived(data.item);
	const back = $derived(`/budget/investissements?depuis=${data.from}`);
</script>

<PageHeader
	back={[back, 'Plan d’investissement']}
	title={item ? 'Modifier un achat prévu' : 'Ajouter un achat prévu'}
/>

<Card>
	{#key item?.id}
		<Form action="?/save">
			<input type="hidden" name="from" value={data.from} />
			<div class="grid gap-3 sm:grid-cols-3">
				<Field
					label="Famille"
					name="family"
					placeholder="Ex. Flotte"
					value={item?.family}
					required
				/>
				<Field
					label="Désignation"
					name="label"
					placeholder="Ex. Remorque pour deux bateaux"
					value={item?.label}
					required
				/>
				<Field
					label="Nature"
					name="nature"
					options={[
						['asset', 'Investissement'],
						['expense', 'Charge (petit matériel)']
					]}
					value={item && !item.isAsset ? 'expense' : 'asset'}
				/>
				<Field
					label="Année"
					name="year"
					format="integer"
					value={item?.year ?? data.from}
					required
				/>
				<Field label="Trimestre" name="quarter" format="integer" value={item?.quarter ?? ''} />
				<Field
					label="Quantité"
					name="quantity"
					format="integer"
					value={item?.quantity ?? 1}
					required
				/>
				<Field
					label="Prix unitaire (€)"
					name="unitPrice"
					format="decimal"
					value={item ? toDecimalString(item.unitPriceCents) : ''}
					required
				/>
				<Field
					label="Financement"
					name="funding"
					placeholder="Ex. Subvention régionale"
					value={item?.funding}
				/>
				<Field
					label="Durée d’amortissement (ans)"
					name="depreciationYears"
					format="integer"
					value={item?.depreciationYears ?? 5}
					required
				/>
				<Field label="Priorité" name="priority" format="integer" value={item?.priority ?? ''} />
			</div>
			<label class="flex gap-2">
				<input type="checkbox" name="approved" checked={item?.approved ?? true} /> Validé
			</label>
			<div class={actions}>
				<Button>Enregistrer l’achat</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{/key}
	{#if item}
		<Confirm
			action="?/remove"
			label="Supprimer l’achat"
			explanation="Cette ligne disparaît du plan. Les dépenses et l’inventaire restent."
		>
			<input type="hidden" name="from" value={data.from} />
		</Confirm>
	{/if}
</Card>
