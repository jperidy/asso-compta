<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import { page } from '$app/state';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { formatDate } from '#lib/domain/dates';
	import {
		categoryLabels,
		categoryList,
		standingLabels,
		standingText,
		standingTone,
		type MemberCategory,
		type StandingState
	} from '#lib/domain/members';
	import { isAdmin } from '#lib/domain/permissions';

	let { data } = $props();
	const f = $derived(data.filter);
	const admin = $derived(isAdmin(page.data.user));

	const states: StandingState[] = ['CURRENT', 'UPCOMING', 'EXPIRED', 'NONE'];
	const stateOptions = (): [string, string][] => [
		['', 'Tous'],
		...states.map((s): [string, string] => [s, standingLabels[s]])
	];

	function mailBadge(row: (typeof data.rows)[number]) {
		if (!row.address) return { tone: 'neutral' as const, text: 'Sans adresse' };
		const mail = row.mail;
		if (mail?.status === 'UNSUBSCRIBED') return { tone: 'warning' as const, text: 'Désinscrit' };
		if (mail?.held) return { tone: 'warning' as const, text: 'À vérifier' };
		if (mail?.status === 'BOUNCED' || mail?.status === 'COMPLAINED')
			return { tone: 'bad' as const, text: 'En erreur' };
		if (mail?.quality === 'SUSPECT') return { tone: 'warning' as const, text: 'Douteuse' };
		if (mail?.quality === 'INVALID') return { tone: 'bad' as const, text: 'Invalide' };
		return {
			tone: row.shared ? ('info' as const) : ('good' as const),
			text: row.shared ? 'Adresse du payeur' : 'Acceptée'
		};
	}
</script>

<PageHeader
	title="Adhérents"
	description={data.lastImport
		? `Dernier import le ${formatDate(data.lastImport)}.`
		: 'Aucun import pour le moment.'}
>
	{#if access.contribute}<Button href="/adherents/nouveau">Ajouter une personne</Button>{/if}
	{#if admin}<Button variant="secondary" href="/adherents/importer">
			Importer depuis OuiRésa
		</Button>{/if}
	{#if access.write}<Button variant="secondary" href="/adherents/regles">
			Règles de validité
		</Button>{/if}
</PageHeader>

<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
	{#each [['Personnes listées', data.counters.total], ['Cotisation à jour', data.counters.membershipCurrent], ['Cotisation expirée', data.counters.membershipExpired], ['Navigants sans licence à jour', data.counters.licenceMissing]] as [label, count] (label)}
		<li class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted text-sm">{label}</p>
			<p class="text-2xl font-bold">{count}</p>
		</li>
	{/each}
</ul>

<Card>
	<FilterForm>
		<SearchField label="Chercher" placeholder="Nom, ville, e-mail…" value={f.q} />
		<Field
			label="Année"
			name="annee"
			options={[
				['', `En cours (${data.shownYear})`],
				...data.years.map((y): [number, string] => [y, String(y)])
			]}
			value={f.year ?? ''}
		/>
		<Field
			label="Catégorie"
			name="categorie"
			options={[
				['', 'Toutes'],
				...categoryList.map((c: MemberCategory): [string, string] => [c, categoryLabels[c]])
			]}
			value={f.category}
		/>
		<Field label="Cotisation" name="cotisation" options={stateOptions()} value={f.membership} />
		<Field label="Licence" name="licence" options={stateOptions()} value={f.licence} />
		<Field label="Situation au" name="au" type="date" value={f.date} />
	</FilterForm>
	<DataTable
		caption="Adhérents et clients"
		columns={['Nom', 'Catégories', 'Cotisation', 'Licence', 'Adresse e-mail']}
		rows={data.rows}
		empty="Aucune personne ne correspond."
	>
		{#snippet cells(row)}
			<td>
				<a href="/adherents/{row.id}">{row.name}</a>{#if row.benefactor}&nbsp;<Badge
						text="Bienfaiteur·rice"
						tone="info"
					/>{/if}
			</td>
			<td>{row.categories.map((c) => categoryLabels[c]).join(', ') || '—'}</td>
			<td>
				<Badge
					tone={standingTone(row.membership.state)}
					text={standingLabels[row.membership.state]}
				/>
				<span class="text-muted block text-sm">{standingText(row.membership, '')}</span>
			</td>
			<td>
				<Badge tone={standingTone(row.licence.state)} text={standingLabels[row.licence.state]} />
				<span class="text-muted block text-sm">{standingText(row.licence, '')}</span>
			</td>
			<td>
				<Badge tone={mailBadge(row).tone} text={mailBadge(row).text} />
				<span class="text-muted block text-sm break-all">{row.address}</span>
			</td>
		{/snippet}
	</DataTable>
</Card>
