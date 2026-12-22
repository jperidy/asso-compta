<script lang="ts">
	import AllocatedCosts from '#lib/components/AllocatedCosts.svelte';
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
	const canAssemble = $derived(write && (data.key.startsWith('c') || data.key.startsWith('f')));
</script>

<PageHeader
	back={data.category
		? [`/inventaire/groupe/c${data.category.id}`, data.category.name]
		: ['/inventaire', 'Inventaire']}
	title={data.name}
	description={data.whole.acquired && `Matériel acquis en ${data.whole.acquired}`}
>
	{#if write && data.items.length}
		<Button
			href={withOrigin(
				`/inventaire/maintenances/nouvelle?groupe=${data.key}`,
				`/inventaire/groupe/${data.key}`
			)}
			variant="secondary"
		>
			Planifier une maintenance
		</Button>
	{/if}
	{#if write && !data.key.startsWith('n') && data.key !== 'sans'}
		<Button href="/inventaire/groupe/{data.key}/associer" variant="secondary">
			Rattacher du matériel existant
		</Button>
	{/if}
	{#if write}<Button href="/inventaire/nouveau?classement={data.key}">
			Ajouter du matériel
		</Button>{/if}
	{#if data.items.length}
		<Button href="/inventaire/etiquettes?groupe={data.key}" variant="secondary">
			Étiquettes QR
		</Button>
	{/if}
</PageHeader>

<div class="grid grid-cols-2 gap-3">
	<StatTile
		label="Valeur d’achat"
		cents={data.whole.valueCents}
		note="{data.whole.objects} matériel(s) au parc"
		icon="box"
	/>
	<StatTile
		label="Valeur actuelle"
		cents={data.whole.netCents}
		note="Indicative, après amortissement"
		icon="chart"
	/>
</div>

{#if data.operations.length}
	<Card title="À faire dans les 30 jours">
		<OperationList operations={data.operations} today={data.today} />
	</Card>
{/if}

{#if data.assemblies.length || canAssemble}
	<Card title="Ensembles" description="Des équipements regroupés ; leurs chiffres s’additionnent.">
		{#if data.assemblies.length}
			<DataTable
				caption="Ensembles"
				columns={['Ensemble', 'Équipements', 'Valeur d’achat', 'Valeur actuelle']}
				rows={data.assemblies}
			>
				{#snippet cells(assembly)}
					<td>
						<a href="/inventaire/ensembles/{assembly.id}">{assembly.name}</a>
						{#if assembly.chain.length > 1}
							<span class="text-muted block text-sm">{assembly.path}</span>
						{/if}
					</td>
					<td>{assembly.records}</td>
					<td class="text-right whitespace-nowrap"><Money cents={assembly.valueCents} /></td>
					<td class="text-right whitespace-nowrap"><Money cents={assembly.netCents} /></td>
				{/snippet}
			</DataTable>
		{:else}
			<p class="text-muted">Aucun ensemble dans ce groupe.</p>
		{/if}
		{#if canAssemble}
			<div>
				<Button
					href={withOrigin(
						`/inventaire/ensembles/nouveau?dans=${data.key}`,
						`/inventaire/groupe/${data.key}`
					)}
					variant="secondary"
				>
					Créer un ensemble
				</Button>
			</div>
		{/if}
	</Card>
{/if}

<AllocatedCosts costs={data.costs} target={/^[cf]\d+$/.test(data.key) ? data.key : undefined} />

<Card title="Matériel">
	<EquipmentTable items={data.items} empty="Aucun matériel ici pour le moment." />
</Card>
