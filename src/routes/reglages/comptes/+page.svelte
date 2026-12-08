<script lang="ts">
	import { button, fullControl } from '#lib/components/ui/styles';
	import AccountSearch from '#lib/components/AccountSearch.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { topics, type Topic } from '#lib/domain/assistant';

	let { data } = $props();
	const labels = $derived(new Map(data.accounts.map((a) => [a.code, a.label])));
</script>

<PageHeader title="Catégories et comptes">
	<Button href="/reglages/comptes/categories/nouvelle">Nouvelle catégorie</Button>
	<Button href="/reglages/comptes/sous-compte" variant="secondary">Ajouter un sous-compte</Button>
</PageHeader>

<div class="bg-primary-soft rounded-xl p-4 text-sm">
	<p>
		<strong>Une catégorie</strong> est le mot simple choisi à la saisie (« Carburant »).
		<strong>Un compte</strong> est le numéro utilisé par la comptabilité (6061). Chaque catégorie renvoie
		vers un compte : les personnes qui saisissent n’ont pas à connaître les numéros.
	</p>
</div>

<Card title="Catégories">
	<FilterForm>
		<SearchField
			label="Rechercher"
			placeholder="Nom, numéro de compte, mot-clé…"
			value={data.search}
		/>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Type</span>
			<select name="type" class={fullControl}>
				<option value="">Tous</option>
				<option value="EXPENSE" selected={data.kind === 'EXPENSE'}>Dépenses</option>
				<option value="INCOME" selected={data.kind === 'INCOME'}>Recettes</option>
			</select>
		</label>
	</FilterForm>
	<DataTable
		caption="Catégories"
		columns={['Catégorie', 'Type', 'Compte', '']}
		rows={data.categories}
		empty="Aucune catégorie ne correspond."
	>
		{#snippet cells(c)}
			<td>
				<strong>{c.label}</strong>
				{#if !c.active}<span class="text-muted">(masquée)</span>{/if}
				<span class="text-muted block text-sm">{c.explanation}</span>
				{#if c.keywords}<span class="text-muted block text-xs">
						Mots-clés : {c.keywords.split(',').join(', ')}
					</span>{/if}
				{#if c.kind === 'EXPENSE' && topics[c.topic as Topic]}
					<span class="text-muted block text-xs">Rubrique d’aide : {topics[c.topic as Topic]}</span>
				{/if}
			</td>
			<td>{c.kind === 'EXPENSE' ? 'Dépense' : 'Recette'}</td>
			<td>
				<span class="tabular-nums">{c.accountCode}</span>
				<span class="text-muted block text-xs">{labels.get(c.accountCode)}</span>
			</td>
			<td>
				<a
					class={button}
					href="/reglages/comptes/categories/{c.id}"
					aria-label="Modifier {c.label}"
				>
					Modifier
				</a>
			</td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Plan comptable">
	<p class="text-muted text-sm">
		Plan comptable général (ANC 2014-03) et comptes propres au secteur non lucratif (ANC 2018-06),
		versions au 1er janvier 2026. Un compte ne se supprime pas : il se désactive.
	</p>
	<AccountSearch accounts={data.accounts} />
</Card>
