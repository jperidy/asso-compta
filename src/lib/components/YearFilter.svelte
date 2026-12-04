<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		years: { label: string }[];
		selected: string;
		children?: Snippet;
	}

	let { years, selected, children }: Props = $props();
</script>

<form method="GET" class="flex flex-wrap items-end gap-3">
	<label class="flex flex-col gap-1">
		<span class="font-medium">Exercice</span>
		<select name="exercice" class="control">
			<option value="">Tous</option>
			{#each years as year (year.label)}
				<option selected={year.label === selected}>{year.label}</option>
			{/each}
		</select>
	</label>
	{@render children?.()}
	<button class="button">Filtrer</button>
</form>
