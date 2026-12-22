<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import { actions } from '#lib/components/ui/styles';
	import PaymentFields from '#lib/components/PaymentFields.svelte';
	import PurchaseForm from '#lib/components/PurchaseForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { untrack } from 'svelte';

	let { data } = $props();
	let paid = $state((page.form?.values?.paid as string) ?? untrack(() => data.usualPaid));
</script>

<PageHeader back={['/depenses', 'Dépenses']} title="Ajouter une dépense" />

<Form upload action="?/save">
	{#if data.draft}
		<input type="hidden" name="draftId" value={data.draft.id} />
		<p class="bg-surface rounded-md p-3" role="status">
			Brouillon repris : {data.draft.label}{data.draft.supplier ? ` (${data.draft.supplier})` : ''}.
			{data.draft.attachments.length} fichier(s) déjà joint(s) seront conservés.
		</p>
	{/if}
	<Card title="1. La facture">
		<FileDrop
			label="Fichier de la facture"
			name="files"
			accept="application/pdf,image/jpeg,image/png,image/webp"
			hint="PDF ou photo, 10 Mo au plus"
			multiple
			camera
		/>
	</Card>
	<Card title="2. Les informations">
		<PurchaseForm
			contacts={data.contacts}
			categories={data.categories}
			axis={data.axis}
			prefill={data.draft ?? undefined}
			purchase={data.copy ?? undefined}
			onwho={(who) => {
				untrack(() => {
					if (who === 'claimant' && paid !== 'no') paid = 'yes';
				});
			}}
		/>
	</Card>
	<Card title="3. Le paiement">
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">Est-elle déjà payée ? (obligatoire)</legend>
			<label class="flex gap-2">
				<input type="radio" name="paid" value="yes" bind:group={paid} required /> Oui, elle est payée
			</label>
			<label class="flex gap-2">
				<input type="radio" name="paid" value="no" bind:group={paid} /> Non, elle reste à payer
			</label>
		</fieldset>
		<div class={['payment', browser && paid !== 'yes' && 'hidden']}>
			<PaymentFields />
		</div>
	</Card>
	<div class={actions}>
		{#if access.write}
			<Button>Enregistrer la dépense</Button>
			<Button variant="secondary" name="again" value="1">
				Enregistrer et en ajouter une autre
			</Button>
		{/if}
		<Button variant={access.write ? 'secondary' : 'primary'} formaction="?/draft" formnovalidate>
			{access.write ? 'Garder en brouillon' : 'Proposer la dépense'}
		</Button>
	</div>
</Form>
{#if data.draft}
	<Confirm
		action="?/discard"
		label="Supprimer le brouillon"
		explanation="Le brouillon disparaît ; ses fichiers restent conservés."
	>
		<input type="hidden" name="draftId" value={data.draft.id} />
	</Confirm>
{/if}
