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
	import Pager from '#lib/components/ui/Pager.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { showCurrent } from '#lib/components/ui/slide';
	import { chip, chipOff, chipOn } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { criterionLabels, type CriterionKind } from '#lib/domain/mail-audience';
	import { standingLabels, standingText, standingTone } from '#lib/domain/members';
	import { isAdmin } from '#lib/domain/permissions';

	let { data } = $props();
	const f = $derived(data.filter);
	const admin = $derived(isAdmin(page.data.user));

	const uid = $props.id();
	const kinds = Object.keys(criterionLabels) as CriterionKind[];
	let adding = $state<HTMLDivElement>();

	const focusFirst = (key: number) => (details: HTMLDetailsElement) => {
		if (untrack(() => data.added) === key) details.querySelector('select')?.focus();
	};

	const narrowed = $derived(Boolean(f.q || data.criteria.length || f.household));
	const views = $derived([
		{ id: null, label: 'Tous', count: data.total },
		...data.views.filter((v) => v.count || v.id === f.view || narrowed)
	]);
	// Open while someone is composing; closed, the summary still says what is asked
	const refined = $derived(data.criteria.length > 0 || page.url.searchParams.has('au'));

	function viewHref(view: string | null) {
		const params = [...page.url.searchParams].filter(([name]) => name !== 'vue' && name !== 'page');
		if (view) params.push(['vue', view]);
		return `/repertoire${params.length ? `?${new URLSearchParams(params)}` : ''}`;
	}

	/** What stops or weakens the messages to this address; nothing to say when all is well */
	function mailBadge(row: (typeof data.rows)[number]) {
		const mail = row.mail;
		if (mail?.status === 'UNSUBSCRIBED') return { tone: 'warning' as const, text: 'Désinscrit' };
		if (mail?.held) return { tone: 'warning' as const, text: 'À vérifier' };
		if (mail?.status === 'BOUNCED' || mail?.status === 'COMPLAINED')
			return { tone: 'bad' as const, text: 'En erreur' };
		if (mail?.quality === 'SUSPECT') return { tone: 'warning' as const, text: 'Douteuse' };
		if (mail?.quality === 'INVALID') return { tone: 'bad' as const, text: 'Invalide' };
		return row.shared ? { tone: 'info' as const, text: 'Adresse du payeur' } : null;
	}
</script>

<PageHeader
	title="Contacts"
	description={data.scope.people && data.lastImport
		? `Adhérents, clients, fournisseurs et partenaires. Dernier import OuiRésa le ${formatDate(data.lastImport)}.`
		: 'Adhérents, clients, fournisseurs et partenaires.'}
>
	{#if access.contribute}<Button href="/repertoire/nouveau">Ajouter un contact</Button>{/if}
	{#if admin}<Button variant="secondary" href="/adherents/importer">
			Importer depuis OuiRésa
		</Button>{/if}
</PageHeader>

{#if data.twins}
	<p
		class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-amber-50 px-4 py-2 text-amber-900 sm:py-3"
	>
		<span>
			{data.twins}
			{data.twins > 1 ? 'personnes ont' : 'personne a'} une fiche en double.
		</span>
		<a href="/repertoire/doublons" class="inline-flex min-h-11 items-center font-medium underline">
			Réunir les fiches
		</a>
	</p>
{/if}

<Card>
	<FilterForm>
		<!-- Enter in a field uses the first button of the form, which must not add or remove a criterion -->
		<button hidden aria-label="Filtrer"></button>
		{#if f.view}<input type="hidden" name="vue" value={f.view} />{/if}
		{#if f.household}<input type="hidden" name="foyer" value={f.household} />{/if}
		<SearchField label="Rechercher" placeholder="Nom, ville, téléphone, e-mail…" value={f.q} />
		{#if data.choices}
			{@const choices = data.choices}
			<details class="sm:basis-full" open={untrack(() => refined)}>
				<summary
					class="text-primary-dark flex min-h-11 w-fit cursor-pointer items-center font-medium underline"
				>
					Plus de filtres{#if data.criteria.length}&nbsp;({data.criteria.length}){/if}
				</summary>
				<div class="flex flex-col gap-3 pt-2">
					<div class="sm:max-w-64">
						<Field label="Situation au" name="au" type="date" value={f.date} />
					</div>
					{#if data.unreadable}
						<p class="rounded-lg bg-amber-50 p-3 text-amber-900">
							Un critère de cette adresse n’est pas lisible : il n’est pas appliqué.
						</p>
					{/if}
					{#if data.criteria.length > 1}
						<p class="text-muted text-sm">
							Les personnes listées remplissent tous les critères. Dans une liste de cases, une
							seule des valeurs cochées suffit.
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
										{choices}
										stateTitle="État au {formatDate(f.date)}"
									/>
								</div>
							</details>
							<Button
								variant="secondary"
								name="retirer"
								value={key}
								aria-label="Retirer le critère {index + 1} : {criterionLabels[criterion.kind]}"
								onclick={() => adding?.querySelector('button')?.focus()}
							>
								Retirer
							</Button>
						</div>
					{/each}
					<div
						bind:this={adding}
						role="group"
						aria-labelledby="{uid}-add"
						class="flex flex-col gap-2"
					>
						<p id="{uid}-add" class="text-sm font-medium">Ajouter un critère</p>
						<div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
							{#each kinds as kind (kind)}
								<Button variant="secondary" name="ajouter" value={kind}>
									{criterionLabels[kind]}
								</Button>
							{/each}
						</div>
					</div>
					{#if access.write}
						<p>
							<a href="/adherents/regles">
								Régler les dates de validité des cotisations et licences
							</a>
						</p>
					{/if}
				</div>
			</details>
		{/if}
	</FilterForm>
	<nav aria-label="Filtres rapides">
		<!-- One line that slides on a phone: the list must not start below the screen -->
		<ul
			{@attach showCurrent(f.view)}
			class="flex gap-2 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-1 sm:flex-wrap"
		>
			{#each views as { id, label, count } (label)}
				{@const active = f.view === id}
				<li class="shrink-0">
					<a
						href={viewHref(active ? null : id)}
						aria-current={active ? 'true' : undefined}
						data-sveltekit-reset="false"
						data-sveltekit-replacestate
						class={[chip, active ? chipOn : chipOff]}
					>
						{label} <span class="tabular-nums">({count})</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>
	<DataTable
		caption="Contacts"
		columns={data.scope.people
			? ['Nom', 'Rôles', 'Cotisation', 'Licence', 'Coordonnées']
			: ['Nom', 'Rôles', 'Coordonnées']}
		rows={data.rows}
		empty="Aucun contact ne correspond."
	>
		{#snippet cells(row)}
			{@const mail = mailBadge(row)}
			<td><a href={row.href}>{row.name}</a></td>
			<!-- On a phone a cell is a line: the empty ones are left out -->
			<td class={[!row.roles.length && !row.benefactor && !row.structure && 'max-sm:hidden!']}>
				<span class="flex flex-wrap gap-1 empty:hidden">
					{#if row.benefactor}<Badge text="Bienfaiteur·rice" tone="info" />{/if}
					{#each row.roles as role (role)}<Badge text={role} />{/each}
					{#if row.structure}<Badge text="Structure" />{/if}
				</span>
			</td>
			{#if data.scope.people}
				<td class={[(row.member?.membership.state ?? 'NONE') === 'NONE' && 'max-sm:hidden!']}>
					{#if row.member && row.member.membership.state !== 'NONE'}
						<Badge
							tone={standingTone(row.member.membership.state)}
							text={standingLabels[row.member.membership.state]}
						/>
						<span class="text-muted block text-sm">
							{row.member.types.join(', ') || standingText(row.member.membership)}
						</span>
					{:else}<span class="text-muted">—</span>{/if}
				</td>
				<td class={[(row.member?.licence.state ?? 'NONE') === 'NONE' && 'max-sm:hidden!']}>
					{#if row.member && row.member.licence.state !== 'NONE'}
						<Badge
							tone={standingTone(row.member.licence.state)}
							text={standingLabels[row.member.licence.state]}
						/>
					{:else}<span class="text-muted">—</span>{/if}
				</td>
			{/if}
			<td class={[!row.address && !row.phone && !row.city && 'max-sm:hidden!']}>
				{#if row.address}<span class="block break-all">{row.address}</span>{/if}
				{#if mail}<Badge tone={mail.tone} text={mail.text} />{/if}
				<span class="text-muted block text-sm empty:hidden">
					{[row.phone, row.city].filter(Boolean).join(' · ')}
				</span>
				{#if !row.address && !row.phone && !row.city}<span class="text-muted">—</span>{/if}
			</td>
		{/snippet}
	</DataTable>
	{#if !data.rows.length && (narrowed || f.view)}
		<p><a href="/repertoire">Effacer la recherche et les filtres</a></p>
	{/if}
	<Pager pages={data.pages} />
</Card>
