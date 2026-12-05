<script lang="ts">
	import { button, fullControl } from '#lib/components/ui/styles';
	import { normalize } from '#lib/domain/assistant';
	import DataTable from './ui/DataTable.svelte';
	import Form from './ui/Form.svelte';

	interface Account {
		code: string;
		label: string;
		custom: boolean;
		active: boolean;
	}

	let { accounts }: { accounts: Account[] } = $props();
	let query = $state('');

	const matches = $derived.by(() => {
		const wanted = normalize(query.trim());
		if (!wanted) return accounts.filter((a) => a.custom);
		return accounts.filter((a) => a.code.startsWith(wanted) || normalize(a.label).includes(wanted));
	});
</script>

<label class="flex max-w-md flex-col gap-1.5">
	<span class="text-sm font-medium">Chercher un numéro ou un libellé</span>
	<input class={fullControl} type="search" bind:value={query} />
</label>
<p class="text-muted text-sm" role="status">
	{query
		? `${matches.length} compte(s) trouvé(s)${matches.length > 50 ? ', les 50 premiers sont affichés' : ''}`
		: 'Sans recherche, seuls vos comptes ajoutés s’affichent.'}
</p>
<DataTable
	caption="Comptes"
	columns={['Numéro', 'Libellé', 'État']}
	rows={matches.slice(0, 50)}
	empty="Aucun compte à afficher."
>
	{#snippet cells(account)}
		<td class="tabular-nums">{account.code}</td>
		<td>{account.label}</td>
		<td>
			<Form action="?/toggleAccount" class="flex items-center gap-2">
				<input type="hidden" name="code" value={account.code} />
				<input type="hidden" name="active" value={account.active ? 'no' : 'yes'} />
				<button
					class={button}
					aria-label="{account.active ? 'Désactiver' : 'Activer'} {account.code}"
				>
					{account.active ? 'Désactiver' : 'Activer'}
				</button>
				{#if !account.active}<span class="text-sm">Désactivé</span>{/if}
			</Form>
		</td>
	{/snippet}
</DataTable>
