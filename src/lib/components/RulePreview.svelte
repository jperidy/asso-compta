<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import type { LineState } from '#lib/domain/bank';
	import { lineStates } from '#lib/domain/bank';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import Badge from './ui/Badge.svelte';
	import Money from './ui/Money.svelte';
	import { button } from './ui/styles';
	import { useMounted } from './ui/mounted.svelte';

	interface Line {
		id: number;
		date: string;
		label: string;
		amountCents: number;
		state: LineState;
		budget: { from: string; to: string } | null;
		nature: { from: string; to: string } | null;
		closed: boolean;
		toBook: boolean;
		manual: boolean;
		changes: boolean;
		selected: boolean;
	}

	let { lines, currentYear }: { lines: Line[]; currentYear: string } = $props();

	const mounted = useMounted();
	const checked = new SvelteSet(untrack(() => lines.filter((l) => l.selected).map((l) => l.id)));
	const years = $derived(
		[...new Set(lines.map((l) => l.date.slice(0, 4)))].map((year) => {
			const own = lines.filter((l) => l.date.startsWith(year));
			return { year, lines: own, total: own.reduce((sum, l) => sum + l.amountCents, 0) };
		})
	);

	const toggle = (id: number, on: boolean) => (on ? checked.add(id) : checked.delete(id));
	function setAll(list: Line[], on: boolean) {
		for (const line of list) if (line.changes) toggle(line.id, on);
	}
</script>

{#each years as { year, lines: own, total } (year)}
	<details open={year === currentYear}>
		<summary class="cursor-pointer font-semibold">
			{year} : {own.length} opération(s), <Money cents={total} />
		</summary>
		{#if mounted.current}
			<div class="mt-2 flex gap-2">
				<button type="button" class={button} onclick={() => setAll(own, true)}>
					Tout cocher {year}
				</button>
				<button type="button" class={button} onclick={() => setAll(own, false)}>
					Tout décocher {year}
				</button>
			</div>
		{/if}
		<ul class="divide-line mt-2 divide-y">
			{#each own as line (line.id)}
				<li class="flex gap-3 py-2">
					{#if line.changes}
						<input
							type="checkbox"
							name="line"
							value={line.id}
							id="line-{line.id}"
							checked={checked.has(line.id)}
							onchange={(event) => toggle(line.id, event.currentTarget.checked)}
						/>
					{:else}
						<span class="w-4 shrink-0"></span>
					{/if}
					<label for={line.changes ? `line-${line.id}` : undefined} class="min-w-0 grow">
						<span class="flex flex-wrap justify-between gap-2">
							<span class="break-words">{formatDate(line.date)} - {line.label}</span>
							<Money cents={line.amountCents} />
						</span>
						<span class="text-muted block text-sm">
							{lineStates[line.state]}
							{#if line.budget}· Poste : {line.budget.from} → {line.budget.to}{/if}
							{#if line.nature}· Écriture : {line.nature.from} → {line.nature.to}{/if}
							{#if line.toBook}· À comptabiliser avec « Appliquer les règles »{/if}
							{#if line.closed}· Exercice clôturé : l’écriture reste inchangée{/if}
						</span>
						{#if line.manual}<Badge tone="warning" text="Choix probablement fait à la main" />{/if}
					</label>
				</li>
			{/each}
		</ul>
	</details>
{/each}
