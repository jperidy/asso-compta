<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { access } from '#lib/components/access.svelte';

	let { data } = $props();
	const sources = { INCOME: 'Recette saisie', IMPORT: 'OuiRésa', MANUAL: 'Fiche adhérent' };
	const write = $derived(access.contribute);
</script>

<PageHeader
	title="Cotisations des adhérents"
	description="Qui a payé, pour quelle période. Une cotisation enregistrée ici est une recette sur le compte 756. Celles d’OuiRésa viennent de l’import des adhérents : elles sont seulement affichées, leur comptabilité passe par l’import des ventes."
>
	{#if write}<Button href="/operations/cotisations/nouvelle">
			Enregistrer une cotisation
		</Button>{/if}
</PageHeader>

<Card title="Cotisations {data.year}">
	<FilterForm>
		<SearchField label="Chercher" placeholder="Nom" value={data.q} />
		<Field label="Année" name="annee" type="number" value={String(data.year)} />
		<Field
			label="Type"
			name="type"
			options={[['', 'Tous'], ...data.types.map((t): [string, string] => [t, t])]}
			value={data.type}
		/>
		<Field
			label="Origine"
			name="origine"
			options={[['', 'Toutes'], ...Object.entries(sources)]}
			value={data.source}
		/>
	</FilterForm>
	{#if data.memberships.length}
		<p>
			<strong>{data.memberships.length} cotisation{data.memberships.length > 1 ? 's' : ''}</strong>,
			<Money cents={data.totalCents} />
		</p>
	{/if}
	<DataTable
		caption="Cotisations de l’année"
		columns={['Adhérent', 'Type', 'Période', 'Origine', 'Montant']}
		rows={data.memberships}
		empty={data.q || data.type || data.source
			? 'Aucune cotisation ne correspond.'
			: 'Aucune cotisation cette année.'}
	>
		{#snippet cells(row)}
			<td><a href={row.href}>{row.name}</a></td>
			<td>{row.type || '—'}</td>
			<td>{formatDate(row.from)} au {formatDate(row.to)}</td>
			<td>
				<Badge text={sources[row.source]} tone={row.source === 'IMPORT' ? 'info' : 'neutral'} />
			</td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Adhérents à jour aujourd’hui">
	{#if data.inRegister}
		<p>
			<a href="/repertoire?vue=a-jour">
				{data.inRegister} personne{data.inRegister > 1 ? 's' : ''} du registre des adhérents
			</a>
		</p>
	{/if}
	{#if data.members.length}
		<p>Par une recette saisie ici ({data.members.length}) :</p>
		<ul class="flex flex-wrap gap-x-6 gap-y-1">
			{#each data.members as member (member.id)}<li>{member.name}</li>{/each}
		</ul>
	{:else if !data.inRegister}
		<p>Aucun adhérent à jour.</p>
	{/if}
</Card>
