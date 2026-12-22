<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { classLabel, equipmentStates } from '#lib/domain/inventory';
	import type { listEquipment } from '#lib/server/services/inventory';
	import TodoBadges from './TodoBadges.svelte';
	import Badge from './ui/Badge.svelte';
	import DataTable from './ui/DataTable.svelte';
	import Icon from './ui/Icon.svelte';
	import Money from './ui/Money.svelte';

	type Item = Awaited<ReturnType<typeof listEquipment>>[number];

	let {
		items,
		classed,
		empty,
		showAssembly = true
	}: { items: Item[]; classed?: boolean; empty?: string; showAssembly?: boolean } = $props();

	const tones = { IN_SERVICE: 'good', OUT_OF_SERVICE: 'warning', DISPOSED: 'neutral' } as const;
	const columns = $derived([
		'Matériel',
		...(classed ? ['Famille'] : []),
		'État',
		'Acquis le',
		'Valeur d’achat',
		'Valeur actuelle',
		'À faire'
	]);
</script>

<DataTable caption="Matériel" {columns} rows={items} {empty}>
	{#snippet cells(item)}
		<td>
			<span class="flex items-center gap-3">
				{#if item.photoId}
					<img
						src="/pieces/{item.photoId}"
						alt=""
						loading="lazy"
						class="size-12 shrink-0 rounded-md object-cover"
					/>
				{:else}
					<span class="bg-surface text-muted grid size-12 shrink-0 place-items-center rounded-md">
						<Icon name="box" />
					</span>
				{/if}
				<span>
					<a href="/inventaire/{item.id}">{item.name}</a>
					<span class="text-muted block text-sm">
						{item.reference}{item.serialNumber && ` · ${item.serialNumber}`}{item.quantity > 1
							? ` · ${item.quantity} articles`
							: ''}
					</span>
					{#if item.assembly && showAssembly}
						<span class="text-muted block text-sm">
							Ensemble <a href="/inventaire/ensembles/{item.assembly.id}">{item.assembly.name}</a>
						</span>
					{/if}
				</span>
			</span>
		</td>
		{#if classed}<td>{classLabel(item)}</td>{/if}
		<td><Badge tone={tones[item.state]} text={equipmentStates[item.state]} /></td>
		<td>{item.acquisitionDate && formatDate(item.acquisitionDate)}</td>
		<td class="text-right whitespace-nowrap">
			{#if item.valueCents}<Money cents={item.valueCents} />{/if}
		</td>
		<td class="text-right whitespace-nowrap">
			{#if item.valueCents}<Money cents={item.netCents} />{/if}
		</td>
		<td><TodoBadges {...item.todo} /></td>
	{/snippet}
</DataTable>
