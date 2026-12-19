<script lang="ts">
	import FilterForm from './ui/FilterForm.svelte';
	import { fullControl } from './ui/styles';
	import { estimates, type Estimate } from '#lib/domain/budget';

	// The accounting page has no estimate to choose: only the bank forecast has two
	let { years, year, estimate }: { years: number[]; year: number; estimate?: Estimate } = $props();
</script>

<div class="flex flex-wrap items-end gap-3 print:hidden">
	<FilterForm submit="Afficher">
		<label class="flex flex-col gap-1">
			<span class="font-medium">Année</span>
			<select name="annee" class={fullControl}>
				{#each years as option (option)}
					<option selected={option === year}>{option}</option>
				{/each}
			</select>
		</label>
		{#if estimate}<label class="flex flex-col gap-1">
				<span class="font-medium">Reste de l’année estimé d’après</span>
				<select name="base" class={fullControl}>
					{#each Object.entries(estimates) as [value, label] (value)}
						<option {value} selected={value === estimate}>{label}</option>
					{/each}
				</select>
			</label>{/if}
	</FilterForm>
</div>
