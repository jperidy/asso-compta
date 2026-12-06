<script lang="ts">
	interface Props {
		saleId: number;
		current: 'couts' | 'produits' | 'prix';
		/** The cost estimate holds salary costs: administrators only */
		costing: boolean;
		done: { couts: boolean; produits: boolean };
	}

	let { saleId, current, costing, done }: Props = $props();

	const steps = $derived(
		[
			...(costing ? [['couts', 'Estimons vos coûts', done.couts] as const] : []),
			['produits', 'Posons les produits', done.produits] as const,
			['prix', 'Contrôlons le prix', false] as const
		].map(([key, label, finished], index) => ({ key, label, finished, number: index + 1 }))
	);
</script>

<nav aria-label="Étapes du devis">
	<ol class={['grid gap-2', steps.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2']}>
		{#each steps as step (step.key)}
			<li>
				<a
					href="/ventes/{saleId}/preparer/{step.key}"
					aria-current={step.key === current ? 'step' : undefined}
					class="border-line hover:border-primary aria-[current=step]:border-primary aria-[current=step]:bg-primary-soft flex items-center gap-3 rounded-xl border bg-white p-3 font-medium"
				>
					<span
						class="bg-surface grid size-8 shrink-0 place-items-center rounded-full font-bold"
						aria-hidden="true"
					>
						{step.finished && step.key !== current ? '✓' : step.number}
					</span>
					<span>
						{step.label}
						{#if step.finished && step.key !== current}
							<span class="text-muted block text-sm font-normal">Fait · modifier</span>
						{/if}
					</span>
				</a>
			</li>
		{/each}
	</ol>
</nav>
