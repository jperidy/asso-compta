<script lang="ts">
	import type { Suggestible } from '#lib/domain/assistant';
	import { today } from '#lib/domain/dates';
	import { toDecimalString } from '#lib/domain/money';
	import { browser } from '$app/env';
	import CategoryPicker from './CategoryPicker.svelte';
	import ContactFields from './ContactFields.svelte';
	import Field from './ui/Field.svelte';

	interface Props {
		contacts: { id: number; name: string; defaultCategoryId: number | null }[];
		categories: Suggestible[];
		split?: boolean;
		/** Told when the person switches between a supplier's invoice and an expense claim */
		onwho?: (who: 'supplier' | 'claimant') => void;
		prefill?: { label: string; amountCents: number };
		axis?: { label: string; values: { id: number; name: string }[] } | null;
		purchase?: {
			contactId: number | null;
			claimantName: string;
			label: string;
			supplierRef: string;
			invoiceDate: string;
			dueDate: string | null;
			amountCents: number;
			categoryId: number;
			axisValueId?: number | null;
			needsReview: boolean;
		};
	}

	let { contacts, categories, axis, split = false, prefill, purchase, onwho }: Props = $props();

	// The form is seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const initial = purchase;
	// svelte-ignore state_referenced_locally
	const seed = prefill;
	let who = $state<'supplier' | 'claimant'>(initial?.claimantName ? 'claimant' : 'supplier');
	$effect(() => onwho?.(who));
	let contactId = $state<string | number>(initial?.contactId ?? '');
	let categoryId = $state<string | number>(initial?.categoryId ?? '');
	let amount = $state(
		initial
			? toDecimalString(initial.amountCents)
			: seed?.amountCents
				? toDecimalString(seed.amountCents)
				: ''
	);

	$effect(() => {
		const usual = contacts.find((c) => String(c.id) === String(contactId))?.defaultCategoryId;
		if (usual && !initial) categoryId = usual;
	});
</script>

<fieldset class="flex flex-col gap-2">
	<legend class="font-medium">De quoi s’agit-il ?</legend>
	<label class="flex gap-2">
		<input type="radio" name="who" value="supplier" bind:group={who} /> Une facture d’un fournisseur
	</label>
	<label class="flex gap-2">
		<input type="radio" name="who" value="claimant" bind:group={who} /> Une note de frais : une personne
		à rembourser
	</label>
</fieldset>
{#if !browser || who === 'supplier'}
	<ContactFields {contacts} noun="Fournisseur" bind:value={contactId} />
{/if}
{#if !browser || who === 'claimant'}
	<Field
		label="Personne à rembourser"
		name="claimantName"
		hint="Laisser vide pour une facture d’un fournisseur"
		value={purchase?.claimantName}
	/>
{/if}
<Field
	label="Objet de la dépense"
	name="label"
	placeholder="Ex. Essence pour les bateaux"
	value={purchase?.label ?? prefill?.label}
	required
/>
<div class="grid gap-4 sm:grid-cols-2">
	<Field
		label="Montant total (€)"
		name="amount"
		format="signed"
		hint="Exemple : 125,40. Un montant négatif correspond à un avoir."
		bind:value={amount}
		required
	/>
	<Field
		label="Numéro de la facture du fournisseur"
		name="supplierRef"
		value={purchase?.supplierRef}
	/>
	<Field
		label="Date de la facture"
		name="invoiceDate"
		type="date"
		value={purchase?.invoiceDate ?? today()}
		required
	/>
	<Field
		label="À payer avant le"
		name="dueDate"
		type="date"
		hint="Facultatif : 30 jours par défaut"
		value={purchase?.dueDate}
	/>
</div>
{#if split}
	<input type="hidden" name="categoryId" value={purchase?.categoryId} />
	<p class="bg-surface rounded-md p-3">
		Cette dépense est répartie sur plusieurs catégories : la répartition se modifie sur sa propre
		page.
	</p>
{:else}
	<CategoryPicker {categories} bind:value={categoryId} />
{/if}
{#if axis && !split}
	<Field
		label={axis.label}
		name="axisValueId"
		options={[['', 'Aucune'], ...axis.values.map((v): [number, string] => [v.id, v.name])]}
		value={purchase?.axisValueId ?? ''}
	/>
{/if}
<label class="flex gap-2">
	<input type="checkbox" name="needsReview" checked={purchase?.needsReview} />
	Je ne suis pas sûr·e de la catégorie (à vérifier)
</label>
