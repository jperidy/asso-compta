<script lang="ts">
	import PriceVerdict from '#lib/components/PriceVerdict.svelte';
	import QuoteSteps from '#lib/components/QuoteSteps.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { costingInput, minimumPrice } from '#lib/domain/costing';
	import { formatEuros, parseHundredths, toDecimalString } from '#lib/domain/money';
	import { totals } from '#lib/domain/sales';

	let { data } = $props();

	// svelte-ignore state_referenced_locally
	let discount = $state(
		data.sale.discountBasisPoints ? toDecimalString(data.sale.discountBasisPoints) : ''
	);
	// svelte-ignore state_referenced_locally
	let participants = $state(String(data.sale.participants ?? ''));
	// svelte-ignore state_referenced_locally
	let minParticipants = $state(String(data.sale.minParticipants ?? ''));

	const sum = $derived(totals(data.sale.lines, parseHundredths(discount) ?? 0));
	const price = $derived(
		data.costing?.input
			? minimumPrice(costingInput(data.costing.input), data.costing.settings)
			: null
	);
</script>

<PageHeader
	back={[`/ventes/${data.sale.id}`, 'Retour au devis']}
	title="Contrôlons le prix"
	description="{data.sale.client} · {data.sale.subject}"
/>
<QuoteSteps saleId={data.sale.id} current="prix" costing={!!data.costing} done={data.done} />

<Form>
	<Card title="Le montant du devis">
		{#if data.sale.lines.length === 0}
			<p class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
				Le devis ne contient encore aucun produit :
				<a href="/ventes/{data.sale.id}/preparer/produits">les poser</a>.
			</p>
		{/if}
		<div class="grid items-start gap-4 sm:grid-cols-3">
			<Field label="Remise (%)" name="discount" format="decimal" bind:value={discount} />
			<Field
				label="Nombre de participants"
				name="participants"
				format="integer"
				bind:value={participants}
			/>
			<Field
				label="Effectif minimum garanti"
				name="minParticipants"
				format="integer"
				bind:value={minParticipants}
			/>
		</div>
		<p class="text-lg" role="status">
			{#if sum.subtotalCents !== sum.totalCents}Sous-total {formatEuros(sum.subtotalCents)} ·{/if}
			<strong>Total {formatEuros(sum.totalCents)}</strong>
		</p>
	</Card>

	{#if data.costing}
		<Card
			title="Couvre-t-il vos frais ?"
			description="Réservé à ceux qui préparent les devis. Rien de ceci ne figure sur le devis."
		>
			{#if price}
				<PriceVerdict
					{price}
					totals={sum}
					participants={Number(participants) || null}
					minParticipants={Number(minParticipants) || null}
				/>
				<p class="text-sm">
					<a href="/ventes/{data.sale.id}/preparer/couts">Modifier l’estimation des coûts</a>
				</p>
			{:else}
				<p>
					Aucune estimation des coûts pour ce devis, donc rien à comparer.
					<a href="/ventes/{data.sale.id}/preparer/couts">Estimer les coûts</a>
				</p>
			{/if}
		</Card>
	{/if}

	<div class="flex flex-wrap items-center gap-3">
		<Button>Enregistrer et relire le devis</Button>
		<a href="/ventes/{data.sale.id}/preparer/produits">← Retour aux produits</a>
	</div>
</Form>
