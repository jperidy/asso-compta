<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import {
		eventKinds,
		groupOperations,
		operationStatus,
		type Operation
	} from '#lib/domain/inventory';
	import { access } from '#lib/components/access.svelte';
	import { page } from '$app/state';
	import { withOrigin } from '#lib/domain/navigation';
	import { isEnabled } from '#lib/domain/modules';
	import { levelOnApp } from '#lib/domain/permissions';
	import Badge from './ui/Badge.svelte';
	import Button from './ui/Button.svelte';

	interface Props {
		operations: Operation[];
		today: string;
		limit?: number;
		/** On the page of a record, naming it again says nothing */
		own?: boolean;
	}

	let { operations, today, limit, own }: Props = $props();

	const write = $derived(access.contribute);
	const groups = $derived(groupOperations(operations));
	const shown = $derived(limit ? groups.slice(0, limit) : groups);
	const origin = $derived(page.url.pathname);
	const tones = { late: 'bad', soon: 'warning', later: 'neutral' } as const;

	/** What the person may do in the team actions; nothing when that part is off */
	const team = $derived(
		isEnabled('/actions', page.data.disabledModules ?? [])
			? levelOnApp(page.data.user?.access, 'actions')
			: 'none'
	);
	// On the home page, the level of the path is not the one of the inventory
	const mayPick = $derived(
		['limited', 'write'].includes(levelOnApp(page.data.user?.access, 'materiel'))
	);
	const follows = $derived(mayPick && (team === 'write' || team === 'limited'));
	const entrust = (item: Operation) =>
		withOrigin(`/actions/nouvelle?maintenance=${item.eventId}`, origin);
	const entrustLabel = $derived(team === 'write' ? 'Confier' : 'M’en charger');
	const on = $derived(isEnabled('/actions', page.data.disabledModules ?? []));
	const followed = (item: Operation) => (on ? item.action : null);

	const done = (item: Operation) =>
		withOrigin(`/inventaire/${item.equipmentId}/journal/${item.eventId}/faite`, origin);
	const edit = (item: Operation) =>
		item.eventId
			? withOrigin(`/inventaire/${item.equipmentId}/journal/${item.eventId}`, origin)
			: `/inventaire/${item.equipmentId}/modifier`;
	const what = (item: Operation) => `${item.label}, ${item.equipment}, le ${formatDate(item.date)}`;
</script>

{#snippet who(item: Operation)}
	{@const action = followed(item)}
	{#if action && team === 'none'}
		<p class="text-muted text-sm">Suivie dans Équipe</p>
	{:else if action}
		<p class="text-sm">
			<a href={withOrigin(`/actions/fiche/${action.id}`, origin)}>
				{action.responsible
					? `Confiée à ${action.responsible}`
					: 'Dans les actions, sans responsable'}
				<span class="sr-only">: {what(item)}</span>
			</a>
		</p>
	{/if}
{/snippet}

{#snippet buttons(item: Operation, single = false)}
	{#if write}
		<span class="flex flex-wrap gap-2">
			{#if item.eventId}
				<Button href={done(item)} variant="secondary" aria-label="Fait : {what(item)}">Fait</Button>
			{/if}
			{#if single && follows && item.eventId && !item.action}
				<Button href={entrust(item)} variant="secondary" aria-label="{entrustLabel} : {what(item)}">
					{entrustLabel}
				</Button>
			{/if}
			{#if !followed(item)}
				<Button href={edit(item)} variant="secondary" aria-label="Modifier : {what(item)}">
					Modifier
				</Button>
			{/if}
		</span>
	{/if}
{/snippet}

<ul class="divide-line divide-y">
	{#each shown as group (group.key)}
		{@const status = operationStatus(group.date, today)}
		<li class="flex flex-col gap-2 py-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="min-w-0">
					<p class="flex flex-wrap items-center gap-2">
						<Badge
							tone={tones[status]}
							text="{status === 'late' ? 'En retard : ' : ''}{formatDate(group.date)}"
						/>
						<strong>{group.label}</strong>
						{#if group.kind}
							<span class="text-muted text-sm">
								{eventKinds[group.kind as keyof typeof eventKinds]}
							</span>
						{/if}
					</p>
					{#if !own && group.items.length === 1}
						<p>
							<a href="/inventaire/{group.equipmentId}">{group.equipment}</a>
							<span class="text-muted text-sm">{group.group}</span>
						</p>
					{/if}
					{#if group.items.length === 1}{@render who(group)}{/if}
				</div>
				{#if group.items.length === 1}
					{@render buttons(group, true)}
				{:else if follows}
					{@const free = group.items.find((item) => item.eventId && !item.action)}
					{#if free}
						<Button
							href={entrust(free)}
							variant="secondary"
							aria-label="{entrustLabel} : {group.label}, {group.items.length} matériels"
						>
							{entrustLabel}
						</Button>
					{/if}
				{/if}
			</div>
			{#if group.items.length > 1}
				<details>
					<summary class="text-primary-dark cursor-pointer font-medium underline">
						{group.items.length} matériels concernés
					</summary>
					<ul class="divide-line divide-y pl-4">
						{#each group.items as item (`${item.equipmentId}-${item.eventId}`)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-2">
								<div>
									<a href="/inventaire/{item.equipmentId}">{item.equipment}</a>
									{@render who(item)}
								</div>
								{@render buttons(item)}
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		</li>
	{/each}
</ul>
{#if limit && groups.length > limit}
	<p class="text-muted text-sm">Et {groups.length - limit} autre(s).</p>
{/if}
