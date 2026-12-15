<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEuros } from '#lib/domain/money';
	import { levelForPath } from '#lib/domain/permissions';
	import { access } from '#lib/components/access.svelte';
	import { button, fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
	let quantities = $state<Record<number, string>>({});
	let method = $state('CASH');
	const write = $derived(access.write);
	const invoices = $derived(!!data.user && levelForPath(data.user.access, '/ventes') !== 'none');
	const count = (id: number) => Number(quantities[id]) || 0;
	const total = $derived(
		data.products.reduce((sum, product) => sum + count(product.id) * product.unitPriceCents, 0)
	);
	const methods: [string, string][] = [
		['CASH', 'Espèces'],
		['CARD', 'Carte bancaire'],
		['CHEQUE', 'Chèque'],
		['TRANSFER', 'Virement']
	];

	// The page stays after a sale: the basket is emptied for the next customer
	$effect(() => {
		if (!data.sold) return;
		quantities = {};
		method = 'CASH';
	});
</script>

<PageHeader
	title="Caisse enregistreuse"
	description="Touchez les articles, choisissez le paiement, encaissez."
>
	<Button href="/comptoir/produits" variant="secondary">Produits</Button>
	<Button href="/comptoir/journee" variant="secondary">Clôturer la journée</Button>
</PageHeader>

{#if data.sold}
	<p class="border-line rounded-xl border bg-white p-4">
		Dernière vente : <strong>{data.sold.number}</strong>,
		<Money cents={data.sold.totalCents} />.
		{#if invoices}<a href="/ventes/{data.sold.id}">Voir le ticket</a>{/if}
	</p>
{/if}

{#if data.products.length === 0}
	<Card>
		<p>
			Aucun produit en vente à la caisse.
			{#if write}<a href="/comptoir/produits/nouveau">Ajoutez votre premier produit</a>.{/if}
		</p>
	</Card>
{:else}
	<Form>
		<Card title="1. Les articles">
			<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
				{#each data.products as product (product.id)}
					<li
						class={[
							'flex flex-col gap-2 rounded-xl border p-2',
							count(product.id) ? 'border-primary bg-primary-soft' : 'border-line'
						]}
					>
						<button
							type="button"
							class="flex flex-1 cursor-pointer flex-col gap-1 rounded-lg text-left"
							aria-label="Ajouter un : {product.name}, {formatEuros(product.unitPriceCents)}"
							onclick={() => (quantities[product.id] = String(count(product.id) + 1))}
						>
							{#if product.photoId}
								<img
									src="/pieces/{product.photoId}"
									alt=""
									class="aspect-square w-full rounded-lg object-cover"
								/>
							{:else}
								<span
									class="bg-surface text-muted grid aspect-square w-full place-items-center rounded-lg"
								>
									<Icon name="box" class="size-10" />
								</span>
							{/if}
							<span class="font-medium break-words">{product.name}</span>
							<span class="text-muted text-sm"><Money cents={product.unitPriceCents} /></span>
						</button>
						<span class="flex items-center gap-2">
							<button
								type="button"
								class="{button} shrink-0 bg-white"
								aria-label="Retirer un : {product.name}"
								onclick={() =>
									(quantities[product.id] = String(Math.max(0, count(product.id) - 1)))}
							>
								−
							</button>
							<label class="sr-only" for="qty-{product.id}">Quantité : {product.name}</label>
							<input
								id="qty-{product.id}"
								name="qty-{product.id}"
								type="number"
								min="0"
								step="1"
								inputmode="numeric"
								placeholder="0"
								class="{fullControl} min-w-0 text-center text-lg font-semibold"
								bind:value={quantities[product.id]}
							/>
						</span>
					</li>
				{/each}
			</ul>
		</Card>
		<Card title="2. Le paiement">
			<fieldset>
				<legend class="sr-only">Moyen de paiement</legend>
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each methods as [value, label] (value)}
						<label
							class="border-line has-checked:border-primary has-checked:bg-primary-soft flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-medium"
						>
							<input type="radio" name="method" {value} bind:group={method} required />
							{label}
						</label>
					{/each}
				</div>
			</fieldset>
			<details>
				<summary class="text-primary-dark cursor-pointer font-medium underline">
					Autre date, ou vente au nom d’une personne
				</summary>
				<div class="mt-3 grid gap-4 sm:grid-cols-2">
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
			</details>
		</Card>
		<div
			class="border-line shadow-card sticky bottom-2 z-10 flex items-center justify-between gap-3 rounded-2xl border bg-white p-3"
		>
			<p class="text-xl" role="status">Total <strong>{formatEuros(total)}</strong></p>
			<Button>Encaisser</Button>
		</div>
	</Form>
{/if}
