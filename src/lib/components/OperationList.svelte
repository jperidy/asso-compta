<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import {
		eventKinds,
		groupOperations,
		operationStatus,
		type Operation
	} from '#lib/domain/inventory';
	import { canWrite } from '#lib/domain/permissions';
	import { page } from '$app/state';
	import { withOrigin } from '#lib/domain/navigation';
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

	const write = $derived(canWrite(page.data.user?.role));
	const groups = $derived(groupOperations(operations));
	const shown = $derived(limit ? groups.slice(0, limit) : groups);
	const origin = $derived(page.url.pathname);
	const tones = { late: 'bad', soon: 'warning', later: 'neutral' } as const;

	const done = (item: Operation) =>
		withOrigin(`/inventaire/${item.equipmentId}/journal/${item.eventId}/faite`, origin);
	const edit = (item: Operation) =>
		item.eventId
			? withOrigin(`/inventaire/${item.equipmentId}/journal/${item.eventId}`, origin)
			: `/inventaire/${item.equipmentId}/modifier`;
	const what = (item: Operation) => `${item.label}, ${item.equipment}, le ${formatDate(item.date)}`;
</script>

{#snippet buttons(item: Operation)}
	{#if write}
		<span class="flex flex-wrap gap-2">
			{#if item.eventId}
				<Button href={done(item)} variant="secondary" aria-label="Fait : {what(item)}">Fait</Button>
			{/if}
			<Button href={edit(item)} variant="secondary" aria-label="Modifier : {what(item)}">
				Modifier
			</Button>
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
				</div>
				{#if group.items.length === 1}{@render buttons(group)}{/if}
			</div>
			{#if group.items.length > 1}
				<details>
					<summary class="text-primary-dark cursor-pointer font-medium underline">
						{group.items.length} matériels concernés
					</summary>
					<ul class="divide-line divide-y pl-4">
						{#each group.items as item (`${item.equipmentId}-${item.eventId}`)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-2">
								<a href="/inventaire/{item.equipmentId}">{item.equipment}</a>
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
