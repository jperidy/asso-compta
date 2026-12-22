<script lang="ts">
	import AllocatedCosts from '#lib/components/AllocatedCosts.svelte';
	import { classKey } from '#lib/domain/inventory';
	import { maxAssemblyDepth } from '#lib/domain/inventory-graph';
	import EquipmentTable from '#lib/components/EquipmentTable.svelte';
	import OperationList from '#lib/components/OperationList.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { access } from '#lib/components/access.svelte';
	import { withOrigin } from '#lib/domain/navigation';

	let { data } = $props();
	const write = $derived(access.write);
	const assembly = $derived(data.assembly);
	const above = $derived(assembly.chain.at(-2));
	const here = $derived(`/inventaire/ensembles/${assembly.id}`);
	const group = $derived(classKey(assembly));
	const canNest = $derived(assembly.level < maxAssemblyDepth);
</script>

<PageHeader
	back={above
		? [`/inventaire/ensembles/${above.id}`, above.name]
		: group
			? [`/inventaire/groupe/${group}`, assembly.fleet?.name ?? assembly.category?.name ?? '']
			: ['/inventaire', 'Inventaire']}
	title={assembly.name}
	description={[
		assembly.category?.name,
		assembly.fleet?.name,
		...assembly.chain.slice(0, -1).map((each) => each.name)
	]
		.filter(Boolean)
		.join(' › ')}
>
	{#if write}
		<Button href="{here}/modifier" variant="secondary">Modifier</Button>
		<Button href={withOrigin(`/inventaire/nouveau?dans=${assembly.id}`, here)}>
			Créer un équipement
		</Button>
	{/if}
</PageHeader>

<div class="grid grid-cols-2 gap-3">
	<StatTile
		label="Valeur d’achat"
		cents={data.whole.valueCents}
		note="{data.whole.objects} équipement(s) au parc, sous-ensembles compris"
		icon="box"
	/>
	<StatTile
		label="Valeur actuelle"
		cents={data.whole.netCents}
		note="Indicative, après amortissement"
		icon="chart"
	/>
</div>

{#if assembly.notes}<p class="whitespace-pre-line">{assembly.notes}</p>{/if}

{#if data.operations.length}
	<Card title="À faire dans les 30 jours">
		<OperationList operations={data.operations} today={data.today} />
	</Card>
{/if}

{#if data.children.length || (write && canNest)}
	<Card
		title="Sous-ensembles"
		description="Un ensemble peut en contenir d’autres, sur trois niveaux au plus."
	>
		{#if data.children.length}
			<DataTable
				caption="Sous-ensembles"
				columns={['Ensemble', 'Équipements', 'Valeur d’achat', 'Valeur actuelle']}
				rows={data.children}
			>
				{#snippet cells(child)}
					<td><a href="/inventaire/ensembles/{child.id}">{child.name}</a></td>
					<td>{child.records}</td>
					<td class="text-right whitespace-nowrap"><Money cents={child.valueCents} /></td>
					<td class="text-right whitespace-nowrap"><Money cents={child.netCents} /></td>
				{/snippet}
			</DataTable>
		{:else}
			<p class="text-muted">Aucun sous-ensemble.</p>
		{/if}
		{#if write && canNest}
			<div>
				<Button
					href={withOrigin(`/inventaire/ensembles/nouveau?dans=a${assembly.id}`, here)}
					variant="secondary"
				>
					Créer un sous-ensemble
				</Button>
			</div>
		{/if}
	</Card>
{/if}

<AllocatedCosts costs={data.costs} target={`a${assembly.id}`} />

<Card title="Équipements">
	<EquipmentTable
		items={data.members}
		showAssembly={false}
		empty="Aucun équipement dans cet ensemble pour le moment."
	/>
	{#if write}
		<div>
			<Button href="{here}/membres" variant="secondary">Ajouter des équipements existants</Button>
		</div>
	{/if}
</Card>
