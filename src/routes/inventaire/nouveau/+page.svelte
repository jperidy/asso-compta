<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { page } from '$app/state';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import AssetFields from '#lib/components/AssetFields.svelte';
	import EquipmentFields from '#lib/components/EquipmentFields.svelte';
	import InvoiceLink from '#lib/components/InvoiceLink.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const invoice = $derived(data.invoice);
	const tracking = $derived(page.form?.values?.tracking);
</script>

<PageHeader
	back={origin()
		? [origin()!, originLabel(origin()!)]
		: data.object
			? [`/inventaire/ensembles/${data.object.id}`, data.object.name]
			: invoice
				? [`/depenses/${invoice.purchaseId}`, 'La dépense']
				: ['/inventaire', 'Inventaire']}
	title={data.object ? `Ajouter un équipement à ${data.object.name}` : 'Ajouter du matériel'}
/>

<Form>
	<Card title="La fiche">
		<EquipmentFields
			classes={data.classes}
			object={data.object}
			name={invoice?.label}
			date={invoice?.date}
			classement={data.classement}
		/>
		<Field label="Nombre d’articles" name="count" format="integer" value="1" />
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">S’il y en a plusieurs, comment les suivre ?</legend>
			<label class="flex items-start gap-2">
				<input type="radio" name="tracking" value="each" checked={tracking !== 'batch'} />
				<span>
					Une fiche pour chacun, numérotée
					<span class="text-muted block text-sm">
						Bateaux, moteurs, remorques : chacun a sa photo et son journal.
					</span>
				</span>
			</label>
			<label class="flex items-start gap-2">
				<input type="radio" name="tracking" value="batch" checked={tracking === 'batch'} />
				<span>
					Une seule fiche pour le lot
					<span class="text-muted block text-sm">Gilets, combinaisons, radios.</span>
				</span>
			</label>
		</fieldset>
	</Card>
	<Card
		title="La valeur"
		description="Facultatif. Le montant total de l’achat, partagé entre les fiches créées."
	>
		<AssetFields
			accounts={data.accounts}
			usualAccounts={data.usualAccounts}
			investments={data.investments}
			{invoice}
		/>
		<InvoiceLink {invoice} pick />
	</Card>
	<div class={actions}>
		<Button>Créer</Button>
		<Button name="next" value="search" variant="secondary">Créer et chercher la facture</Button>
	</div>
</Form>
