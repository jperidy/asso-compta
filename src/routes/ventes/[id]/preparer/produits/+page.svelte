<script lang="ts">
	import QuoteSteps from '#lib/components/QuoteSteps.svelte';
	import SaleLines, { blankLine } from '#lib/components/SaleLines.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { button } from '#lib/components/ui/styles';
	import { formatEuros, parseHundredths, toDecimalString } from '#lib/domain/money';
	import { totals } from '#lib/domain/sales';

	let { data } = $props();

	const mounted = useMounted();
	const fields = (list: typeof data.lines) =>
		list.map((line) => ({
			designation: line.designation,
			quantity: toDecimalString(line.quantityHundredths),
			unit: line.unit,
			unitPrice: toDecimalString(line.unitPriceCents),
			axisValueId: line.axisValueId ? String(line.axisValueId) : ''
		}));
	const signature = $derived(JSON.stringify(data.lines));
	let picking = $state(false);
	// svelte-ignore state_referenced_locally
	let lines = $state(fields(data.lines));
	let seen = $state('');
	// A product added or kept on the server comes back as new lines
	$effect(() => {
		if (signature !== seen) {
			seen = signature;
			lines = data.lines.length ? fields(data.lines) : [blankLine(), blankLine()];
		}
	});
	const sum = $derived(
		totals(
			lines.map((line) => ({
				designation: line.designation,
				unit: line.unit,
				quantityHundredths: parseHundredths(line.quantity) ?? 0,
				unitPriceCents: parseHundredths(line.unitPrice) ?? 0
			})),
			data.discountBasisPoints
		)
	);
</script>

<PageHeader
	back={[`/ventes/${data.sale.id}`, 'Retour au devis']}
	title="Posons les produits"
	description="{data.sale.client} · {data.sale.subject}"
/>
<QuoteSteps saleId={data.sale.id} current="produits" costing={data.costingStep} done={data.done} />

{#snippet catalogue(close: () => void)}
	{#if data.products.length}
		<ul class="divide-line divide-y">
			{#each data.products as product (product.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						<strong>{product.name}</strong>
						<span class="text-muted block text-sm">
							{formatEuros(product.unitPriceCents)} / {product.unit}
						</span>
					</span>
					<button
						class={button}
						formaction="?/addProduct"
						name="product"
						value={product.id}
						onclick={() => setTimeout(close)}
						aria-label="Ajouter {product.name} au devis"
					>
						Ajouter
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p>Le catalogue est vide.</p>
	{/if}
	<p class="text-sm"><a href="/ventes/produits">Gérer les produits</a></p>
{/snippet}

<Form action="?/save">
	<!-- The Enter key presses the first button of a form: make it the plain save -->
	<button class="sr-only" tabindex="-1" aria-hidden="true">Enregistrer</button>
	<Card
		title="Ce que contient le devis"
		description="Choisissez dans vos produits, ou écrivez une ligne libre. Le prix d’un produit est copié dans le devis : le modifier plus tard n’y change rien."
	>
		{#if mounted.current}
			<div>
				<Button type="button" variant="secondary" onclick={() => (picking = true)}>
					Ajouter un produit du catalogue
				</Button>
			</div>
		{/if}

		<SaleLines bind:lines keepable axis={data.axis} />
		<p class="text-right text-lg" role="status">
			{#if sum.subtotalCents !== sum.totalCents}Sous-total {formatEuros(sum.subtotalCents)} ·{/if}
			<strong>Total {formatEuros(sum.totalCents)}</strong>
		</p>
	</Card>
	<div class="flex flex-wrap items-center gap-3">
		<Button formaction="?/next">Enregistrer et continuer</Button>
		<Button variant="secondary">Enregistrer</Button>
		<a href="/ventes/{data.sale.id}/preparer/prix">Passer cette étape</a>
		{#if data.costingStep}
			<a href="/ventes/{data.sale.id}/preparer/couts">← Retour aux coûts</a>
		{/if}
	</div>

	<!-- After the buttons above: the first button of a form is the one the Enter key presses -->
	{#if mounted.current}
		<Modal title="Ajouter un produit du catalogue" bind:open={picking}>
			{#snippet children(close)}{@render catalogue(close)}{/snippet}
		</Modal>
	{:else}
		<details class="rounded-xl border p-3">
			<summary class="cursor-pointer font-medium">Ajouter un produit du catalogue</summary>
			<div class="mt-3">{@render catalogue(() => {})}</div>
		</details>
	{/if}
</Form>
