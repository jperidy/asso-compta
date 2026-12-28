<script lang="ts">
	import { shortList } from '#lib/domain/inventory';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { page } from '$app/state';
	import ActionBadge from '#lib/components/actions/ActionBadge.svelte';
	import Person from '#lib/components/actions/Person.svelte';
	import { task } from '#lib/components/actions/links';
	import { here } from '#lib/components/origin';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { chip, chipOff, chipOn, fullControl } from '#lib/components/ui/styles';
	import {
		actionNatures,
		formatEffort,
		periodDates,
		periods,
		plural,
		situations,
		type Period,
		waitsFor
	} from '#lib/domain/actions';
	import { shortDay } from '#lib/domain/day-names';
	import { originParam } from '#lib/domain/navigation';

	let { data } = $props();
	const filters = $derived(data.filters);

	/** The same list with something else asked for; the page number starts again */
	const link = (changes: Record<string, string>) => {
		const query = new SvelteURLSearchParams(page.url.search);
		query.delete('page');
		for (const [name, value] of Object.entries(changes)) {
			if (value) query.set(name, value);
			else query.delete(name);
		}
		const text = query.toString();
		return `/actions/pilotage${text ? `?${text}` : ''}`;
	};
	const periodLink = (period: string) => link({ periode: period, du: '', au: '' });
	const assignTo = $derived(
		`/actions/pilotage?/assign&${originParam}=${encodeURIComponent(here())}`
	);
	const more = $derived(
		Boolean(
			filters.nature ||
			filters.event ||
			((filters.from || filters.to) && !filters.period) ||
			filters.by !== 'echeance' ||
			filters.sort !== 'echeance'
		)
	);
	const columns = ['Action', 'Responsable', 'Échéance', 'Durée', 'Statut', 'Projet'];
</script>

{#snippet table()}
	<DataTable
		caption="Actions"
		{columns}
		rows={data.actions}
		empty="Aucune action ne correspond à ces filtres."
	>
		{#snippet cells(action)}
			<td>
				<div class="flex items-start gap-2">
					{#if data.director && action.open}
						<input
							type="checkbox"
							name="action"
							value={action.id}
							checked={page.form?.lists?.action?.includes(String(action.id)) ?? false}
							aria-label="Choisir : {action.title}"
							class="mt-1 size-5 shrink-0"
						/>
					{/if}
					<div>
						<a href={task(`/actions/fiche/${action.id}`)} class="font-medium">{action.title}</a>
						{#if action.parent || action.equipment.length}
							<p class="text-muted text-sm">
								{action.parent
									? `Sous-action de « ${action.parent.title} »`
									: shortList(action.equipment)}
							</p>
						{/if}
					</div>
				</div>
			</td>
			<td>
				<Person person={action.responsible} />
				{#if action.proposed && !action.responsible}
					<p class="text-sm">Proposition : {action.proposed.name}</p>
				{/if}
			</td>
			<td class="whitespace-nowrap">
				{action.dueDate ? shortDay(action.dueDate) : 'Sans date'}
			</td>
			<!-- A phone keeps what says who and when: the rest is one tap away -->
			<td class="whitespace-nowrap max-sm:hidden!">{formatEffort(action.estimatedMinutes)}</td>
			<td>
				<ActionBadge {action} />
				{#if action.lateText || action.risk}
					<p class="text-sm">{action.lateText || action.risk}</p>
				{:else if action.open && action.blockers.length}
					<p class="text-sm">{waitsFor(action.blockers.map((one) => one.title))}</p>
				{/if}
			</td>
			<td class="max-sm:hidden!">
				{#if action.event}
					<a href="/actions/projets/{action.event.id}">{action.event.name}</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
{/snippet}

<PageHeader title="Pilotage" description="Toutes les actions, à filtrer et à trier.">
	{#if data.contributes}<Button href={task('/actions/nouvelle')}>Nouvelle action</Button>{/if}
	{#if data.relayed}
		<Button href="/actions/sans-compte" variant="secondary">Personnes sans compte</Button>
	{/if}
	{#if data.director}
		<Button href="/actions/personnes" variant="secondary">Personnes</Button>
	{/if}
</PageHeader>

<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
	{#each data.tiles as tile (tile.id)}
		{@const on = filters.situation === tile.id}
		<li class="contents">
			<a
				href={on ? '/actions/pilotage' : `/actions/pilotage?situation=${tile.id}`}
				aria-current={on ? 'true' : undefined}
				class="border-line hover:border-primary aria-[current=true]:border-primary aria-[current=true]:bg-primary-soft shadow-card flex flex-col rounded-2xl border bg-white p-3 no-underline sm:p-4"
			>
				<strong class={['text-2xl', tile.alert && tile.count ? 'text-red-800' : 'text-ink']}>
					{tile.count}
				</strong>
				<span class="text-muted text-sm">{tile.label}</span>
			</a>
		</li>
	{/each}
</ul>

<Card title="Liste">
	<nav aria-label="Période" class="flex flex-wrap gap-2">
		<a
			href={periodLink('')}
			class="{chip} {!filters.from && !filters.to ? chipOn : chipOff}"
			aria-current={!filters.from && !filters.to ? 'true' : undefined}
		>
			Toutes les dates
		</a>
		{#each Object.entries(periods) as [id, label] (id)}
			<a
				href={periodLink(id)}
				class="{chip} {filters.period === (id as Period) ? chipOn : chipOff}"
				aria-current={filters.period === id ? 'true' : undefined}
			>
				{label}
			</a>
		{/each}
	</nav>
	<FilterForm>
		<SearchField label="Rechercher" placeholder="Action, matériel" value={filters.q} />
		<FilterSelect
			label="Situation"
			name="situation"
			value={filters.situation}
			options={[['', 'Toutes'], ...Object.entries(situations)]}
		/>
		<FilterSelect
			label="Responsable"
			name="responsable"
			value={filters.person}
			options={[
				['', 'Tous'],
				['aucun', 'Sans responsable'],
				...data.people.map((p): [number, string] => [p.id, p.name])
			]}
		/>
		<details class="basis-full" open={more}>
			<summary class="text-primary-dark cursor-pointer py-2 font-medium underline">
				Nature, projet, dates et tri
			</summary>
			<div class="mt-1 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				<FilterSelect
					label="Nature"
					name="nature"
					value={filters.nature}
					options={[['', 'Toutes'], ...Object.entries(actionNatures)]}
				/>
				<FilterSelect
					label="Projet"
					name="projet"
					value={filters.event}
					options={[
						['', 'Tous'],
						['aucun', 'Hors projet'],
						...data.events.map((e): [number, string] => [e.id, e.label])
					]}
				/>
				<Field label="Du" name="du" type="date" value={filters.from} />
				<Field label="Au" name="au" type="date" value={filters.to} />
				<FilterSelect
					label="Date prise en compte"
					name="par"
					value={filters.by}
					options={Object.entries(periodDates)}
				/>
				<FilterSelect
					label="Trier par"
					name="tri"
					value={filters.sort}
					options={Object.entries(data.sorts)}
				/>
			</div>
		</details>
	</FilterForm>

	<p>
		<strong>{plural(data.pages.total, 'action')}</strong>, {formatEffort(data.minutes)} estimées.
		<a href="/actions/pilotage?situation=">Effacer les filtres</a>
	</p>

	{#if data.director && data.actions.some((action) => action.open)}
		<Form action={assignTo} guarded={false}>
			<div class="bg-surface flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center">
				<label for="assign-to" class="font-medium">Confier les actions cochées à</label>
				<select id="assign-to" name="personId" class="{fullControl} sm:max-w-64">
					<option value="">Choisir une personne</option>
					{#each data.assignable as person (person.id)}
						<option value={person.id}>{person.name}</option>
					{/each}
				</select>
				<Button variant="secondary">Confier</Button>
				{#if page.form?.message}
					<p role="alert" class="font-medium text-red-800">
						{page.form.errors?.personId ?? page.form.message}
					</p>
				{/if}
			</div>
			{@render table()}
		</Form>
	{:else}
		{@render table()}
	{/if}
	<Pager pages={data.pages} />
</Card>
