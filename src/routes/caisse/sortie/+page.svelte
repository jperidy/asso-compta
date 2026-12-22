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
	let mode = $state((page.form?.values?.mode as string) ?? 'purchase');
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
	title="Espèces versées"
	description="De l’argent liquide sort de la caisse : achat, remboursement d’une note de frais…"
/>

<Card>
	<Form>
		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">À quoi correspondent ces espèces ?</legend>
			<label class="flex gap-2">
				<input type="radio" name="mode" value="purchase" bind:group={mode} /> Au paiement d’une dépense
				ou d’une note de frais déjà saisie
			</label>
			<label class="flex gap-2">
				<input type="radio" name="mode" value="pending" bind:group={mode} /> Je n’ai pas encore le justificatif
				: je le rattacherai plus tard
			</label>
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Date du versement"
				name="date"
				type="date"
				max={today()}
				value={today()}
				required
			/>
			<Field label="Montant versé (€)" name="amount" format="decimal" required />
			{#if mode === 'purchase'}
				<Field
					label="Dépense payée"
					name="purchaseId"
					options={[
						['', 'Choisir une dépense'],
						...data.purchases.map((p): [number, string] => [
							p.id,
							`${p.number} - ${p.who} - ${p.label} - reste ${formatEuros(remainingOf(p.amountCents, p.payments))}`
						])
					]}
				/>
			{:else}
				<Field
					label="Libellé"
					name="label"
					placeholder="Ex. Remboursement de frais à Camille, achat de peinture"
					required
				/>
			{/if}
		</div>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/caisse" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
