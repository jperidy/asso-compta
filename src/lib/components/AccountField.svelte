<script lang="ts">
	import Field from './ui/Field.svelte';

	interface Props {
		/** The accounts of the asset categories, named in plain words */
		usual: { code: string; label: string }[];
		accounts: { code: string; label: string }[];
		value: string;
	}

	let { usual, accounts, value }: Props = $props();

	const known = $derived(usual.some((account) => account.code === value));
	const choices = $derived<[string, string][]>([
		['', 'Non précisé'],
		...usual.map((a): [string, string] => [a.code, `${a.label} (${a.code})`]),
		...(value && !known
			? [
					[value, `${accounts.find((a) => a.code === value)?.label ?? 'Compte'} (${value})`] as [
						string,
						string
					]
				]
			: [])
	]);
</script>

<div class="row-span-3 flex flex-col gap-2">
	<Field
		label="Type de bien (compte)"
		name="accountCode"
		options={choices}
		{value}
		hint="Un bateau ou un moteur : matériel nautique (2188) ; un jeu de voiles ou un mât : voiles et gréements (2181)"
	/>
	<details>
		<summary class="text-primary-dark cursor-pointer text-sm underline">
			Chercher un autre compte
		</summary>
		<div class="mt-2">
			<Field
				label="Autre compte (remplace le type ci-dessus)"
				name="otherAccount"
				options={[
					['', 'Aucun'],
					...accounts.map((a): [string, string] => [a.code, `${a.code} ${a.label}`])
				]}
				hint="Tapez un numéro ou un mot, ex. « transport »"
			/>
		</div>
	</details>
</div>
