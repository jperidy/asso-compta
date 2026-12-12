<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const sale = $derived(data.sale);
	const back = $derived(carry(`/ventes/${sale.id}`));
	const accountOptions = $derived(
		data.accounts.map((account): [string, string] => [
			account.code,
			`${account.code} ${account.label}`
		])
	);
</script>

<PageHeader back={[back, `Facture ${sale.externalRef}`]} title="Reclasser les lignes" />

<Card
	title="Classement de la facture {sale.externalRef}"
	description="Le compte de produits et l’axe d’analyse se corrigent ici. Une ligne modifiée garde votre choix : une reprise ultérieure ne la change pas. Si le compte change, l’écriture est annulée puis comptabilisée de nouveau."
>
	<Form>
		{#each sale.lines as line (line.id)}
			<fieldset class="flex flex-col gap-3 rounded-md border border-gray-300 p-3 sm:flex-row">
				<legend class="px-1 font-medium">
					{line.designation}
					{#if line.modified}<Badge tone="info" text="Modifié ici" />{/if}
				</legend>
				<Field
					label="Compte de produits"
					name="account-{line.id}"
					options={accountOptions}
					value={line.accountCode}
					disabled={line.accountCode === '4191'}
				/>
				{#if data.axis}
					<Field
						label={data.axis.label}
						name="axis-{line.id}"
						options={[
							['', 'Aucune'],
							...data.axis.values.map((value): [number, string] => [value.id, value.name])
						]}
						value={line.axisValueId ?? ''}
					/>
				{/if}
			</fieldset>
		{/each}
		<div class={actions}>
			<Button>Enregistrer le classement</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
