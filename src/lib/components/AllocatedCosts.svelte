<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';
	import { kindNames, type AllocationKind } from '#lib/domain/allocation';

	interface Props {
		costs: {
			totalCents: number;
			allocations: {
				id: number;
				category: string;
				shareCents: number;
				targetKind: AllocationKind;
				targetName: string;
				purchase: { label: string } | null;
				transaction: { label: string } | null;
			}[];
		};
		/** `e12`, `a3`, `f1`, `c2`: where a new allocation from here goes; none when it cannot be chosen */
		target?: string;
	}

	let { costs, target }: Props = $props();
</script>

<Card
	title="Coûts rattachés"
	description="Parts de dépenses mises sur ce matériel, pour le suivi : la comptabilité ne change pas."
>
	{#if costs.allocations.length}
		<p>Total : <strong><Money cents={costs.totalCents} /></strong></p>
		<ul class="divide-line divide-y">
			{#each costs.allocations as row (row.id)}
				<li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
					<span>
						<a href={withOrigin(`/inventaire/affectations/${row.id}`, here())}>
							{row.purchase?.label ?? row.transaction?.label}
						</a>
						<span class="text-muted block text-xs">
							{row.category} - rattaché à {kindNames[row.targetKind].toLowerCase()}
							{row.targetName}
						</span>
					</span>
					<span>
						<Money cents={row.shareCents} />
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune dépense n’est rattachée ici pour le moment.</p>
	{/if}
	{#if access.write && target}
		<div>
			<Button
				href={withOrigin(`/inventaire/affectations/nouvelle?cible=${target}`, here())}
				variant="secondary"
			>
				Rattacher une dépense
			</Button>
		</div>
	{/if}
</Card>
