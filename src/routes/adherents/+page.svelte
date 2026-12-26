<script lang="ts">
	import { untrack } from 'svelte';
	import { access } from '#lib/components/access.svelte';
	import CriterionFields from '#lib/components/CriterionFields.svelte';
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
	import { criterionLabels, type CriterionKind } from '#lib/domain/mail-audience';
	import { standingLabels, standingText, standingTone } from '#lib/domain/members';
	import { isAdmin } from '#lib/domain/permissions';

	let { data } = $props();
	const f = $derived(data.filter);
	const admin = $derived(isAdmin(page.data.user));

	const uid = $props.id();
	const kinds = Object.keys(criterionLabels) as CriterionKind[];
	let adding: HTMLDivElement;

	const focusFirst = (key: number) => (details: HTMLDetailsElement) => {
		if (untrack(() => data.added) === key) details.querySelector('select')?.focus();
	};

	const cards = $derived([
		[null, 'Personnes trouvées', data.total],
		['a-jour', 'Cotisation à jour', data.counters['a-jour']],
		['expiree', 'Cotisation expirée', data.counters.expiree],
		['sans-licence', 'Adhérents à jour sans licence', data.counters['sans-licence']]
	] as const);

	function quickHref(quick: string | null) {
		const params = [...page.url.searchParams].filter(([name]) => name !== 'vue');
		if (quick) params.push(['vue', quick]);
		return `/adherents?${new URLSearchParams(params)}`;
	}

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

<nav aria-label="Filtres rapides">
	<ul class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		{#each cards as [quick, label, count] (label)}
			{@const active = f.quick === quick}
			<li>
				<a
					href={quickHref(active ? null : quick)}
					aria-current={active ? 'true' : undefined}
					data-sveltekit-reset="false"
					data-sveltekit-replacestate
					class={[
						'shadow-card hover:border-primary block h-full rounded-2xl border p-4 text-inherit no-underline transition',
						active ? 'border-primary bg-primary-soft ring-primary ring-1' : 'border-line bg-white'
					]}
				>
					<span class="text-muted block text-sm">{label}</span>
					<span class="block text-2xl font-bold">{count}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<Card>
	<FilterForm>
		<!-- Enter in a field uses the first button of the form, which must not add or remove a criterion -->
		<button hidden aria-label="Filtrer"></button>
		{#if f.quick}<input type="hidden" name="vue" value={f.quick} />{/if}
		<SearchField label="Chercher" placeholder="Nom, ville, e-mail…" value={f.q} />
		<Field label="Situation au" name="au" type="date" value={f.date} />
		<div class="flex flex-col gap-3 sm:basis-full">
			{#if data.unreadable}
				<p class="rounded-lg bg-amber-50 p-3 text-amber-900">
					Un critère de cette adresse n’est pas lisible : il n’est pas appliqué.
				</p>
			{/if}
			{#if data.criteria.length > 1}
				<p class="text-muted text-sm">
					Les personnes listées remplissent tous les critères. Dans une liste de cases, une seule
					des valeurs cochées suffit.
				</p>
			{/if}
			{#each data.criteria as { key, criterion, problem, summary }, index (key)}
				<div
					class="border-line flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start"
				>
					<input type="hidden" name="row" value={key} />
					<input type="hidden" name="kind_{key}" value={criterion.kind} />
					<details
						class="min-w-0 flex-1"
						open={untrack(() => data.added === key || Boolean(problem))}
						{@attach focusFirst(key)}
					>
						<summary class="min-h-11 cursor-pointer py-2">
							<strong>{criterionLabels[criterion.kind]}</strong> : {summary}
						</summary>
						<div class="flex flex-col gap-4 pt-2">
							<CriterionFields
								{key}
								{criterion}
								choices={data.choices}
								stateTitle="État au {formatDate(f.date)}"
							/>
						</div>
					</details>
					<Button
						variant="secondary"
						name="retirer"
						value={key}
						aria-label="Retirer le critère {index + 1} : {criterionLabels[criterion.kind]}"
						onclick={() => adding.querySelector('button')?.focus()}
					>
						Retirer
					</Button>
				</div>
			{/each}
			<div bind:this={adding} role="group" aria-labelledby="{uid}-add" class="flex flex-col gap-2">
				<p id="{uid}-add" class="text-sm font-medium">Ajouter un critère</p>
				<div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
					{#each kinds as kind (kind)}
						<Button variant="secondary" name="ajouter" value={kind}>{criterionLabels[kind]}</Button>
					{/each}
				</div>
			</div>
		</div>
	</FilterForm>
	<DataTable
		caption="Adhérents et clients"
		columns={['Nom', 'Type de cotisation', 'Cotisation', 'Licence', 'Adresse e-mail']}
		rows={data.rows}
		empty="Aucune personne ne correspond."
	>
		{#snippet cells(row)}
			<td>
				<a href="/adherents/{row.id}">{row.name}</a>{#if row.benefactor}&nbsp;<Badge
						text="Bienfaiteur·rice"
						tone="info"
					/>{/if}{#if row.structure}&nbsp;<Badge text="Structure" />{/if}
			</td>
			<td>{row.membershipTypes.join(', ') || '—'}</td>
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
