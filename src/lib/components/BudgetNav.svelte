<script lang="ts">
	import { page } from '$app/state';
	import FilterForm from './ui/FilterForm.svelte';
	import { fullControl } from './ui/styles';
	import { estimates, type Estimate } from '#lib/domain/budget';

	// The accounting page has no estimate to choose: only the bank forecast has two
	let { years, year, estimate }: { years: number[]; year: number; estimate?: Estimate } = $props();

	const query = $derived(`?annee=${year}${estimate ? `&base=${estimate}` : ''}`);
	const links = [
		['/budget', 'Budget'],
		['/budget/tresorerie', 'Trésorerie'],
		['/budget/detail', 'Détail et saisie']
	];
</script>

<div class="flex flex-wrap items-end justify-between gap-3 print:hidden">
	<nav aria-label="Budget">
		<ul class="border-line flex flex-wrap gap-1 rounded-xl border bg-white p-1">
			{#each links as [href, label] (href)}
				<li>
					<a
						href="{href}{query}"
						aria-current={page.url.pathname === href ? 'page' : undefined}
						class="text-muted hover:bg-surface aria-[current=page]:bg-primary block rounded-lg px-3 py-1.5 font-medium aria-[current=page]:text-white"
					>
						{label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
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
