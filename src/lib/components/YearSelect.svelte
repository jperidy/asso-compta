<script lang="ts">
	let { name, years, selected }: { name: string; years: number[]; selected: number } = $props();
</script>

<form method="GET" class="flex flex-wrap items-end gap-3">
	<label class="flex flex-col gap-1">
		<span class="font-medium">Année</span>
		<select {name} class="control">
			{#each years as year (year)}
				<option selected={year === selected}>{year}</option>
			{/each}
		</select>
	</label>
	<button class="button bg-white">Afficher</button>
</form>
