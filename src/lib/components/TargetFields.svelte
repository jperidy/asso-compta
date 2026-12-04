<script lang="ts">
	import Field from './ui/Field.svelte';

	interface Props {
		categories: { id: number; label: string; kind: 'EXPENSE' | 'INCOME' }[];
		incoming?: boolean;
		suffix?: string;
		required?: boolean;
	}

	let { categories, incoming, suffix = '', required }: Props = $props();
	let target = $state('');

	// The categories matching the direction of the money come first
	const first = $derived(incoming ? 'INCOME' : 'EXPENSE');
	const ordered = $derived(
		[...categories].sort((a, b) => Number(a.kind !== first) - Number(b.kind !== first))
	);
	const options = $derived<[string, string][]>([
		['', 'Choisir'],
		['account:58', 'Virement entre mes comptes'],
		...ordered.map((c): [string, string] => [
			`category:${c.id}`,
			`${c.kind === 'INCOME' ? 'Recette' : 'Dépense'} : ${c.label}`
		]),
		['account:164', 'Emprunt : capital reçu ou remboursé'],
		['account:6611', 'Emprunt : intérêts'],
		['account:421', 'Salaires nets versés'],
		['account:431', 'Cotisations sociales (URSSAF)'],
		['other:', 'Autre compte comptable…']
	]);
</script>

<Field
	label="Nature{suffix}"
	name="target{suffix.trim()}"
	{options}
	{required}
	bind:value={target}
/>
<Field
	label="Numéro de compte{suffix}"
	name="code{suffix.trim()}"
	list="chart-accounts"
	hint="Pour « Autre compte comptable »."
	format="integer"
/>
