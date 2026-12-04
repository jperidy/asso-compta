<script lang="ts">
	import Field from '../ui/Field.svelte';

	let { organization: o }: { organization: Record<string, unknown> } = $props();

	const mentions = [
		['vatMention', 'Mention sur la TVA', true],
		['paymentTerms', 'Conditions de paiement des factures', true],
		['quoteConditions', 'Conditions des devis', false],
		['latePaymentTerms', 'Pénalités de retard', false],
		['bankDetails', 'Coordonnées bancaires', false]
	] as const;
	const months = [
		'Janvier',
		'Février',
		'Mars',
		'Avril',
		'Mai',
		'Juin',
		'Juillet',
		'Août',
		'Septembre',
		'Octobre',
		'Novembre',
		'Décembre'
	];
</script>

<p class="text-muted text-sm">
	Ces textes figurent sur vos documents. Faites-les valider par votre cabinet comptable.
</p>
{#each mentions as [name, label, required] (name)}
	<Field {label} {name} {required} value={String(o[name] ?? '')} multiline />
{/each}
<div class="grid items-start gap-4 sm:grid-cols-3">
	<Field
		label="Validité d’un devis (jours)"
		name="quoteValidityDays"
		format="integer"
		value={Number(o.quoteValidityDays)}
	/>
	<Field
		label="Délai de paiement (jours)"
		name="paymentDelayDays"
		format="integer"
		value={Number(o.paymentDelayDays)}
	/>
	<Field
		label="Début de l’exercice comptable"
		name="fiscalYearStartMonth"
		hint="S’applique aux exercices créés ensuite."
		options={months.map((month, index): [number, string] => [index + 1, month])}
		value={Number(o.fiscalYearStartMonth)}
	/>
</div>
