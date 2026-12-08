<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { classLabel, equipmentStates } from '#lib/domain/inventory';

	let { data } = $props();
	const write = $derived(data.user?.role !== 'VIEWER');
	const tones = { IN_SERVICE: 'good', OUT_OF_SERVICE: 'warning', DISPOSED: 'neutral' } as const;
</script>

<PageHeader title="Inventaire" description="Le matériel, sa valeur et son histoire.">
	<Button href="/inventaire/classement" variant="secondary">Catégories et flottes</Button>
	<Button href="/inventaire/valeurs" variant="secondary">Valeurs et amortissements</Button>
	{#if data.user?.role === 'ADMIN'}
		<Button href="/inventaire/import" variant="secondary">Importer</Button>
	{/if}
	{#if write}<Button href="/inventaire/nouveau">Ajouter du matériel</Button>{/if}
</PageHeader>

{#if data.total}
	<div class="grid grid-cols-2 gap-3">
		<StatTile
			label="Valeur d’achat"
			cents={data.valueCents}
			note="Sur les {data.records} fiche(s) affichée(s), {data.count} article(s)"
			icon="box"
		/>
		<StatTile
			label="Reste à amortir"
			cents={data.netCents}
			note="Indicatif, à la fin de l’exercice"
			icon="chart"
		/>
	</div>
{/if}

{#if data.due.length}
	<Card title="Échéances à surveiller ({data.due.length})">
		<ul class="divide-line max-h-60 divide-y overflow-y-auto">
			{#each data.due as item (item.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2">
					<a href="/inventaire/{item.id}">{item.name}</a>
					<Badge
						tone={item.due === 'late' ? 'bad' : 'warning'}
						text="{item.due === 'late' ? 'Dépassée depuis le' : 'Avant le'} {formatDate(
							item.dueDate
						)}"
					/>
				</li>
			{/each}
		</ul>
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
						<span class="flex flex-wrap gap-2">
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

{#if data.overview.length}
	<Card title="Par catégorie et flotte">
		<details>
			<summary class="text-primary-dark cursor-pointer font-medium underline">
				Voir la répartition
			</summary>
			<ul class="divide-line divide-y">
				{#each data.overview as category (category.key)}
					<li class="py-2">
						<p class="flex flex-wrap justify-between gap-2 font-medium">
							<a href="/inventaire?classement={category.key}">{category.name}</a>
							<span>{category.objects} objet(s) · <Money cents={category.valueCents} /></span>
						</p>
						{#if category.fleets.length}
							<ul class="pl-5">
								{#each category.fleets as fleet (fleet.key)}
									<li class="flex flex-wrap justify-between gap-2">
										<a href="/inventaire?classement={fleet.key}">{fleet.name}</a>
										<span class="text-muted">
											{fleet.objects} objet(s) · <Money cents={fleet.valueCents} />
										</span>
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	</Card>
{/if}

<Card>
	{#if data.total}
		<FilterForm>
			<SearchField label="Rechercher" placeholder="Nom, numéro de série…" value={data.search} />
			<label class="flex flex-col gap-1">
				<span class="font-medium">Catégorie ou flotte</span>
				<select name="classement" class={fullControl}>
					<option value="">Toutes</option>
					{#each data.classes as [value, label] (value)}
						<option {value} selected={data.choice === value}>{label}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span class="font-medium">État</span>
				<select name="etat" class={fullControl}>
					<option value="">Présent au parc</option>
					{#each Object.entries(equipmentStates) as [value, label] (value)}
						<option {value} selected={data.state === value}>{label}</option>
					{/each}
					<option value="tous" selected={data.state === 'tous'}>Tout</option>
				</select>
			</label>
		</FilterForm>
		<DataTable
			caption="Matériel"
			columns={['Matériel', 'Catégorie', 'État', 'Acquis le', 'Valeur', 'Reste à amortir']}
			rows={data.pages.items}
			empty="Aucun matériel ne correspond."
			href={(item) => `/inventaire/${item.id}`}
		>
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
							<span
								class="bg-surface text-muted grid size-12 shrink-0 place-items-center rounded-md"
							>
								<Icon name="box" />
							</span>
						{/if}
						<span>
							<a href="/inventaire/{item.id}">{item.name}</a>
							<span class="text-muted block text-sm">
								{item.reference}{item.serialNumber && ` · ${item.serialNumber}`}{item.quantity > 1
									? ` · ${item.quantity} articles`
									: ''}{item.parts ? ` · ${item.parts} élément(s)` : ''}{item.parent
									? ` · dans ${item.parent.name}`
									: ''}
							</span>
						</span>
					</span>
				</td>
				<td>{classLabel(item)}</td>
				<td><Badge tone={tones[item.state]} text={equipmentStates[item.state]} /></td>
				<td>{item.acquisitionDate && formatDate(item.acquisitionDate)}</td>
				<td class="text-right">
					{#if item.totalCents}<Money cents={item.totalCents} />{/if}
				</td>
				<td class="text-right">
					{#if item.totalCents}<Money cents={item.totalNetCents} />{/if}
				</td>
			{/snippet}
		</DataTable>
		<Pager pages={data.pages} />
	{:else}
		<p>
			Aucun matériel pour le moment. Ajoutez une fiche{data.user?.role === 'ADMIN'
				? ', ou importez un inventaire existant'
				: ''}.
		</p>
	{/if}
</Card>
