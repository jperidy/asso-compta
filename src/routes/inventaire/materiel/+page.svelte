<script lang="ts">
	import EquipmentTable from '#lib/components/EquipmentTable.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { equipmentStates } from '#lib/domain/inventory';

	let { data } = $props();
</script>

<PageHeader back={['/inventaire', 'Inventaire']} title="Tout le matériel" />

<Card>
	<FilterForm>
		<SearchField label="Rechercher" placeholder="Nom, numéro de série…" value={data.search} />
		<FilterSelect
			label="Catégorie ou flotte"
			name="classement"
			value={data.choice}
			options={[['', 'Toutes'], ...data.classes]}
		/>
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
	<p class="text-muted text-sm" role="status">
		{data.records} fiche(s), {data.count} article(s)
	</p>
	<EquipmentTable items={data.pages.items} classed empty="Aucun matériel ne correspond." />
	<Pager pages={data.pages} />
</Card>
