<script lang="ts">
	import { fullControl } from '#lib/components/ui/styles';
	import FilterForm from './ui/FilterForm.svelte';
	let { name, years, selected }: { name: string; years: number[]; selected: number } = $props();
</script>

<FilterForm>
	<label class="flex flex-col gap-1">
		<span class="font-medium">Année</span>
		<select {name} class={fullControl}>
			{#each years as year (year)}
				<option selected={year === selected}>{year}</option>
			{/each}
		</select>
	</label>
</FilterForm>
