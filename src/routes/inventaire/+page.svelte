<script lang="ts">
	import { isAdmin } from '#lib/domain/permissions';
	import OperationList from '#lib/components/OperationList.svelte';
	import TodoBadges from '#lib/components/TodoBadges.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { actions, fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { access } from '#lib/components/access.svelte';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader title="Inventaire" description="Le matériel, ce qu’il vaut et ce qu’il reste à faire.">
	{#if write}
		{#if data.total}
			<Button href="/inventaire/maintenances/nouvelle?origine=%2Finventaire" variant="secondary">
				Planifier une maintenance
			</Button>
		{/if}
		<Button href="/inventaire/nouveau">Ajouter du matériel</Button>
	{/if}
</PageHeader>

{#if data.total}
	<form method="GET" action="/inventaire/materiel" role="search" class="flex flex-wrap gap-2">
		<label class="sr-only" for="find">Trouver un matériel</label>
		<input
			id="find"
			type="search"
			name="q"
			class="{fullControl} min-w-0 flex-1"
			placeholder="Trouver un matériel : nom, numéro, lieu…"
		/>
		<Button variant="secondary">Chercher</Button>
	</form>

	<Card title="À faire dans les 30 jours">
		{#if data.operations.length}
			<OperationList operations={data.operations} today={data.today} limit={6} />
		{:else}
			<p class="text-muted">Rien à faire pour le moment.</p>
		{/if}
		<p><a href="/inventaire/maintenances">Voir tout le planning</a></p>
	</Card>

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

	<Card title="Par catégorie et flotte">
		<DataTable
			caption="Matériel par catégorie et flotte"
			columns={[
				'Catégorie ou flotte',
				'Fiches',
				'Valeur d’achat',
				'Valeur actuelle',
				'Acquis en',
				'À faire'
			]}
			rows={data.rows}
			empty="Aucune catégorie : classez le matériel pour le voir ici."
			href={(row) => `/inventaire/groupe/${row.key}`}
		>
			{#snippet cells(row)}
				<td>
					<a href="/inventaire/groupe/{row.key}" class={row.fleet ? 'sm:pl-6' : 'font-semibold'}>
						{row.name}
					</a>
					{#if row.fleet}<span class="sr-only"> (flotte)</span>{/if}
				</td>
				<td class="text-right">
					{row.objects}
					{#if row.kinds.length}
						<span class="text-muted block text-sm">
							{row.kinds.map((each) => `${each.count} ${each.kind}`).join(' · ')}
						</span>
					{/if}
				</td>
				<td class="text-right whitespace-nowrap">
					{#if row.valueCents}<Money cents={row.valueCents} />{/if}
				</td>
				<td class="text-right whitespace-nowrap">
					{#if row.valueCents}<Money cents={row.netCents} />{/if}
				</td>
				<td class="whitespace-nowrap">{row.acquired}</td>
				<td><TodoBadges {...row.todo} /></td>
			{/snippet}
		</DataTable>
		<p><a href="/inventaire/materiel">Voir tout le matériel en une liste</a></p>
	</Card>
{:else}
	<Card>
		<p>
			Aucun matériel pour le moment. Ajoutez une fiche{isAdmin(data.user)
				? ', ou importez un inventaire existant'
				: ''}.
		</p>
	</Card>
{/if}

{#if data.incomplete && (write || access.limited)}
	<Card
		title="Fiches à compléter ({data.incomplete})"
		description="Un numéro de série ou une photo manque encore."
	>
		<div><Button href="/inventaire/completer">Les compléter à la suite</Button></div>
	</Card>
{/if}

{#if data.pending.length && write}
	<Card
		title="Achats à reporter dans l’inventaire ({data.pending.length})"
		description="Des dépenses classées en immobilisation qu’aucune valeur ne mentionne encore."
	>
		<details>
			<summary class="text-primary-dark cursor-pointer font-medium underline">
				Voir les achats
			</summary>
			<ul class="divide-line max-h-72 divide-y overflow-y-auto">
				{#each data.pending as purchase (purchase.id)}
					{@const name = `${formatDate(purchase.invoiceDate)} - ${purchase.contact?.name ?? purchase.claimantName} - ${purchase.label}`}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2">
						<span>
							<a href="/depenses/{purchase.id}">{name}</a>
							<span class="text-muted block text-sm"><Money cents={purchase.amountCents} /></span>
						</span>
						<span class={actions}>
							<Button
								href="/inventaire/nouveau?depense={purchase.id}"
								variant="secondary"
								aria-label="Nouvelle fiche pour {name}"
							>
								Nouvelle fiche
							</Button>
							<Button
								href="/inventaire/valeurs/nouvelle?depense={purchase.id}"
								variant="secondary"
								aria-label="Fiche existante pour {name}"
							>
								Fiche existante
							</Button>
						</span>
					</li>
				{/each}
			</ul>
		</details>
	</Card>
{/if}

<Card title="Gérer l’inventaire">
	<div class={actions}>
		<Button href="/inventaire/classement" variant="secondary">Catégories et flottes</Button>
		<Button href="/inventaire/valeurs" variant="secondary">Valeurs et amortissements</Button>
		{#if isAdmin(data.user)}
			<Button href="/inventaire/import" variant="secondary">Importer</Button>
		{/if}
	</div>
</Card>
