<script lang="ts">
	import { fullControl } from '#lib/components/ui/styles';
	import FilterForm from './ui/FilterForm.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		years: { label: string }[];
		selected: string;
		children?: Snippet;
	}

	let { years, selected, children }: Props = $props();
</script>

<FilterForm>
	<label class="flex flex-col gap-1">
		<span class="font-medium">Exercice</span>
		<select name="exercice" class={fullControl}>
			<option value="">Tous</option>
			{#each years as year (year.label)}
				<option selected={year.label === selected}>{year.label}</option>
			{/each}
		</select>
	</label>
	{@render children?.()}
</FilterForm>
