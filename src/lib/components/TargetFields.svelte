<script lang="ts">
	import { useMounted } from './ui/mounted.svelte';
	import { untrack } from 'svelte';
	import { preferOptions, usualAccounts } from '#lib/domain/bank';
	import Field from './ui/Field.svelte';

	interface Props {
		categories: { id: number; label: string; kind: 'EXPENSE' | 'INCOME'; isAsset: boolean }[];
		chart: { code: string; label: string }[];
		incoming?: boolean;
		initial?: { target: string; code: string };
		suffix?: string;
		/** Number in the field names, when the labels do not show it */
		index?: string;
		required?: boolean;
		/** Values of the list to put first: the ones usually chosen for this operation */
		preferred?: string[];
	}

	let {
		categories,
		chart,
		incoming,
		initial,
		suffix = '',
		index = suffix.trim(),
		required,
		preferred = []
	}: Props = $props();
	let target = $state(untrack(() => initial?.target ?? ''));
	const mounted = useMounted();

	// The categories matching the direction of the money come first
	const first = $derived(incoming ? 'INCOME' : 'EXPENSE');
	const ordered = $derived(
		[...categories].sort((a, b) => Number(a.kind !== first) - Number(b.kind !== first))
	);
	const all = $derived<[string, string][]>([
		['', 'Choisir'],
		['account:53', usualAccounts['53']!],
		['account:58', usualAccounts['58']!],
		...ordered.map((c): [string, string] => [
			`category:${c.id}`,
			c.isAsset ? c.label : `${c.kind === 'INCOME' ? 'Recette' : 'Dépense'} : ${c.label}`
		]),
		...['164', '6611'].map((code): [string, string] => [`account:${code}`, usualAccounts[code]!]),
		['other:', 'Autre compte comptable…']
	]);
	const options = $derived(preferOptions(all, preferred));
</script>

<Field
	label="Catégorie{suffix}"
	name="target{index}"
	{options}
	{required}
	hint={preferred.length ? 'En tête : les choix habituels pour ce libellé.' : undefined}
	bind:value={target}
/>
<!-- Only asked for when no usual choice fits; always there without JavaScript -->
{#if !mounted.current || target === 'other:'}
	<Field
		label="Compte comptable{suffix}"
		name="code{index}"
		value={initial?.code ?? ''}
		options={[
			['', 'Chercher par numéro ou intitulé'],
			...chart.map((a): [string, string] => [a.code, `${a.code} - ${a.label}`])
		]}
		hint="Un compte du plan comptable, pour « Autre compte comptable »."
	/>
{/if}
