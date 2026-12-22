<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { today } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import { remainingOf } from '#lib/domain/payments';
	import { page } from '$app/state';

	let { data } = $props();
	let mode = $state((page.form?.values?.mode as string) ?? 'invoice');
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
	title="Espèces reçues"
	description="De l’argent liquide entre dans la caisse."
/>

<Card>
	<Form>
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">À quoi correspondent ces espèces ?</legend>
			<label class="flex gap-2">
				<input type="radio" name="mode" value="invoice" bind:group={mode} /> Au règlement d’une facture
			</label>
			<label class="flex gap-2">
				<input type="radio" name="mode" value="income" bind:group={mode} /> À une recette sans facture
				(cotisation, vente au comptoir…)
			</label>
			<label class="flex gap-2">
				<input type="radio" name="mode" value="pending" bind:group={mode} /> Je ne sais pas encore : je
				le rattacherai plus tard
			</label>
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Date de réception"
				name="date"
				type="date"
				max={today()}
				value={today()}
				required
			/>
			<Field label="Montant reçu (€)" name="amount" format="decimal" required />
			{#if mode === 'invoice'}
				<Field
					label="Facture réglée"
					name="saleId"
					options={[
						['', 'Choisir une facture'],
						...data.sales.map((s): [number, string] => [
							s.id,
							`${s.number} - ${s.client} - reste ${formatEuros(remainingOf(s.totalCents, s.payments))}`
						])
					]}
				/>
			{:else}
				<Field
					label="Libellé"
					name="label"
					placeholder="Ex. Cotisation, vente à la buvette, espèces d’un parent"
					required
				/>
			{/if}
			{#if mode === 'income'}
				<Field
					label="Catégorie"
					name="categoryId"
					options={data.categories.map((c): [number, string] => [c.id, c.label])}
				/>
			{/if}
		</div>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/caisse" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
