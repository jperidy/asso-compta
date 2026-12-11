<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEuros } from '#lib/domain/money';
	import { button, fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
	let quantities = $state<Record<number, string>>({});
	const total = $derived(
		data.products.reduce(
			(sum, product) => sum + (Number(quantities[product.id]) || 0) * product.unitPriceCents,
			0
		)
	);
	const methods: [string, string][] = [
		['CASH', 'Espèces'],
		['CARD', 'Carte bancaire'],
		['CHEQUE', 'Chèque'],
		['TRANSFER', 'Virement']
	];
	let method = $state('CASH');
</script>

<PageHeader
	title="Caisse enregistreuse"
	description="Une vente, une facture numérotée et réglée en un geste."
>
	<Button href="/comptoir/journee" variant="secondary">Clôturer la journée</Button>
</PageHeader>

<Form>
	<Card title="1. Les articles">
		{#if data.products.length === 0}
			<p>Aucun produit au catalogue : <a href="/ventes/produits">ajoutez vos produits</a>.</p>
		{:else}
			<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.products as product (product.id)}
					<li class="border-line flex items-center justify-between gap-3 rounded-xl border p-3">
						<label class="flex flex-col" for="qty-{product.id}">
							<span class="font-medium">{product.name}</span>
							<span class="text-muted text-sm"><Money cents={product.unitPriceCents} /></span>
						</label>
						<span class="flex items-center gap-2">
							<button
								type="button"
								class={button}
								aria-label="Retirer un : {product.name}"
								onclick={() =>
									(quantities[product.id] = String(
										Math.max(0, (Number(quantities[product.id]) || 0) - 1)
									))}
							>
								−
							</button>
							<input
								id="qty-{product.id}"
								name="qty-{product.id}"
								type="number"
								min="0"
								step="1"
								inputmode="numeric"
								class="{fullControl} w-16 text-center"
								bind:value={quantities[product.id]}
							/>
							<button
								type="button"
								class={button}
								aria-label="Ajouter un : {product.name}"
								onclick={() =>
									(quantities[product.id] = String((Number(quantities[product.id]) || 0) + 1))}
							>
								+
							</button>
						</span>
					</li>
				{/each}
			</ul>
		{/if}
		<p class="text-right text-xl" role="status">Total <strong>{formatEuros(total)}</strong></p>
	</Card>
	<Card title="2. L’encaissement">
		<fieldset class="flex flex-wrap gap-4">
			<legend class="font-medium">Moyen de paiement</legend>
			{#each methods as [value, label] (value)}
				<label class="flex items-center gap-2">
					<input type="radio" name="method" {value} bind:group={method} required />
					{label}
				</label>
			{/each}
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Date de la vente"
				name="date"
				type="date"
				max={data.today}
				value={data.today}
				required
			/>
			<Field
				label="Client (facultatif)"
				name="contactId"
				options={[
					['', 'Client de passage'],
					...data.contacts.map((c): [number, string] => [c.id, c.name])
				]}
			/>
		</div>
		<div><Button>Encaisser</Button></div>
	</Card>
</Form>
