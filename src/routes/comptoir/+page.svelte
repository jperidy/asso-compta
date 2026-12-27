<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { canFullScreen, enterFullScreen, leaveFullScreen } from '#lib/components/full-screen';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { counterMethods } from '#lib/domain/labels';
	import { formatEuros } from '#lib/domain/money';
	import { levelForPath } from '#lib/domain/permissions';
	import { access } from '#lib/components/access.svelte';
	import { button, fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
	let quantities = $state<Record<number, string>>({});
	let method = $state('CASH');
	let given = $state('');
	const write = $derived(access.write);
	const invoices = $derived(!!data.user && levelForPath(data.user.access, '/ventes') !== 'none');
	const count = (id: number) => Number(quantities[id]) || 0;
	const set = (id: number, quantity: number) => {
		quantities[id] = String(quantity);
		refused = undefined;
	};
	const total = $derived(
		data.products.reduce((sum, product) => sum + count(product.id) * product.unitPriceCents, 0)
	);
	/** Without a single picture, the tiles are shorter and more of them fit */
	const pictures = $derived(data.products.some((product) => product.photoId));
	const basket = $derived(data.products.filter((product) => count(product.id) > 0));
	const givenCents = $derived(Math.round(Number(given.replace(',', '.')) * 100) || 0);
	const changeCents = $derived(givenCents - total);
	const short = $derived(method === 'CASH' && givenCents > 0 && changeCents < 0);
	// The browser explains and goes to the field; an empty one says nothing about the cash
	let givenField = $state<HTMLInputElement>();
	$effect(() => {
		givenField?.setCustomValidity(short ? `Il manque ${formatEuros(-changeCents)}.` : '');
	});
	/** What the server refused, until the ticket changes */
	let refused = $derived(page.form?.message as string | undefined);
	const methods = Object.entries(counterMethods);

	let canExpand = $state(false);
	let expanded = $state(false);
	onMount(() => {
		canExpand = canFullScreen();
		expanded = document.fullscreenElement !== null;
		// The other pages are not made for it
		return () => void leaveFullScreen();
	});

	// The page stays after a sale: the basket is emptied for the next customer
	$effect(() => {
		if (!data.sold) return;
		quantities = {};
		method = 'CASH';
		given = '';
	});
</script>

<svelte:head><title>Caisse - Gestion</title></svelte:head>
<svelte:document onfullscreenchange={() => (expanded = document.fullscreenElement !== null)} />

<header class="flex flex-wrap items-center gap-x-4 gap-y-2">
	<Button variant="secondary" href="/comptoir/journee">← Quitter la caisse</Button>
	<h1 class="text-2xl font-bold">Caisse</h1>
	{#if data.sold}
		<p role="status" class="max-sm:order-last max-sm:basis-full">
			Dernière vente : <strong>{data.sold.number}</strong>,
			<Money cents={data.sold.totalCents} />.
			{#if invoices}<a href="/ventes/{data.sold.id}">Voir le ticket</a>{/if}
		</p>
	{/if}
	{#if canExpand}
		<button
			type="button"
			class="{button} bg-white max-sm:hidden sm:ml-auto"
			onclick={() => (expanded ? leaveFullScreen() : enterFullScreen())}
		>
			{expanded ? 'Réduire' : 'Plein écran'}
		</button>
	{/if}
</header>

{#if data.products.length === 0}
	<Card>
		<p>
			Aucun produit en vente à la caisse.
			{#if write}<a href="/comptoir/produits/nouveau">Ajoutez votre premier produit</a>.{/if}
		</p>
	</Card>
{:else}
	<!-- On a wide screen nothing scrolls but the articles: the ticket and the total stay in sight -->
	<Form
		class="flex flex-col gap-4 lg:grid lg:h-[calc(100dvh-6.5rem)] lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)_auto]"
	>
		<section
			aria-labelledby="articles"
			class="border-line shadow-card rounded-2xl border bg-white p-4 relative lg:row-span-2 lg:overflow-y-auto"
		>
			<h2 id="articles" class="sr-only">Articles</h2>
			<ul class="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
				{#each data.products as product (product.id)}
					<li
						class={[
							'flex flex-col gap-2 rounded-xl border p-2',
							count(product.id) ? 'border-primary bg-primary-soft' : 'border-line'
						]}
					>
						<button
							type="button"
							class="flex min-h-16 flex-1 cursor-pointer flex-col gap-1 rounded-lg text-left"
							aria-label="Ajouter un : {product.name}, {formatEuros(product.unitPriceCents)}"
							onclick={() => set(product.id, count(product.id) + 1)}
						>
							{#if product.photoId}
								<img
									src="/pieces/{product.photoId}"
									alt=""
									class="aspect-square w-full rounded-lg object-cover"
								/>
							{:else if pictures}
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
								onclick={() => set(product.id, Math.max(0, count(product.id) - 1))}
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
		</section>
		<div class="relative flex flex-col gap-4 lg:overflow-y-auto">
			<Card title="Ticket">
				{#if !basket.length}<p class="text-muted">Touchez un article pour l’ajouter.</p>{/if}
				<ul class="divide-line divide-y empty:hidden">
					{#each basket as product (product.id)}
						<li class="flex justify-between gap-3 py-2">
							<span>{count(product.id)} × {product.name}</span>
							<Money cents={count(product.id) * product.unitPriceCents} />
						</li>
					{/each}
				</ul>
			</Card>
			<div id="paiement" class="scroll-mt-4">
				<Card title="Paiement">
					<fieldset>
						<legend class="sr-only">Moyen de paiement</legend>
						<div class="grid grid-cols-2 gap-2">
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
					{#if method === 'CASH'}
						<div class="flex flex-col gap-3">
							<div>
								<label class="font-medium" for="given">Espèces reçues en euros (facultatif)</label>
								<input
									bind:this={givenField}
									id="given"
									name="given"
									type="text"
									inputmode="decimal"
									autocomplete="off"
									class="{fullControl} mt-1 text-lg"
									bind:value={given}
								/>
							</div>
							{#if givenCents > 0 && total > 0}
								<p class="text-xl" role="status">
									{#if changeCents >= 0}
										Monnaie à rendre <strong>{formatEuros(changeCents)}</strong>
									{:else}
										Il manque <strong>{formatEuros(-changeCents)}</strong>
									{/if}
								</p>
							{/if}
						</div>
					{/if}
					<details>
						<summary class="text-primary-dark min-h-11 cursor-pointer py-2.5 font-medium underline">
							Autre date, ou vente au nom d’une personne
						</summary>
						<div class="mt-3 flex flex-col gap-4">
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
			</div>
		</div>
		<div
			class="border-line shadow-card max-lg:sticky bottom-2 z-10 flex items-center justify-between gap-3 rounded-2xl border bg-white p-3"
		>
			<div class="min-w-0">
				<p class="text-xl" role="status">Total <strong>{formatEuros(total)}</strong></p>
				<!-- The payment is further down on a phone: the bar says how it is about to be recorded -->
				<p class="lg:hidden">
					<a href="#paiement" class="inline-flex min-h-6 items-center underline">
						{counterMethods[method as keyof typeof counterMethods]}
					</a>{#if short}
						· il manque {formatEuros(
							-changeCents
						)}{:else if method === 'CASH' && givenCents > 0 && total > 0}
						· à rendre <strong>{formatEuros(changeCents)}</strong>{/if}
				</p>
				{#if refused}<p role="alert" class="font-medium text-red-800">{refused}</p>{/if}
			</div>
			<Button>Encaisser</Button>
		</div>
	</Form>
{/if}
