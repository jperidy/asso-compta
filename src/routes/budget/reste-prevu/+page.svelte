<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions, fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const editable = $derived(access.write && data.current);
	const sign = (product: boolean) => (product ? 1 : -1);
	const groups = $derived([
		{ title: 'Produits', rows: data.rows.filter((row) => row.product) },
		{ title: 'Charges', rows: data.rows.filter((row) => !row.product) }
	]);
</script>

<PageHeader
	title="Reste prévu {data.year}"
	description="Ce qui doit encore être comptabilisé d’ici le 31 décembre {data.year}, poste par poste. Le réalisé est celui de la comptabilité au {formatDate(
		data.asOf
	)}."
/>

<Form>
	{#each groups as group (group.title)}
		{#if group.rows.length}
			<Card title={group.title}>
				<div class="overflow-x-auto">
					<table class="w-full">
						<caption class="sr-only">{group.title} : reste prévu par poste</caption>
						<thead>
							<tr class="text-muted text-left text-sm">
								<th scope="col" class="py-2 pr-4">Poste</th>
								<th scope="col" class="py-2 pr-4 text-right">Réalisé</th>
								<th scope="col" class="py-2 pr-4 text-right">Proposé</th>
								<th scope="col" class="py-2 text-right">Reste prévu retenu</th>
							</tr>
						</thead>
						<tbody>
							{#each group.rows as row (row.key)}
								<tr class="border-line border-t">
									<th scope="row" class="py-2 pr-4 text-left font-medium">
										{row.name}
										{#if row.corrected}<span class="text-muted text-sm">(corrigé)</span>{/if}
									</th>
									<td class="py-2 pr-4 text-right tabular-nums">
										<Money cents={row.actualCents * sign(row.product) || 0} />
									</td>
									<td class="py-2 pr-4 text-right tabular-nums">
										<Money cents={row.proposedCents * sign(row.product) || 0} />
									</td>
									<td class="py-2 text-right">
										{#if editable}
											<input
												name="reste-{row.key}"
												value={toDecimalString(row.remainingCents * sign(row.product) || 0)}
												inputmode="decimal"
												aria-label="Reste prévu en euros : {row.name}"
												class="{fullControl} max-w-36 text-right"
											/>
										{:else}
											<Money cents={row.remainingCents * sign(row.product) || 0} />
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</Card>
		{/if}
	{/each}
	{#if editable}
		<p class="text-muted text-sm">
			Mettez 0 si plus rien n’est attendu. Les postes laissés tels quels ne sont pas modifiés. Pour
			reprendre le calcul proposé d’un poste, ouvrez-le depuis le <a
				href="/budget?annee={data.year}"
			>
				budget
			</a>.
		</p>
		<div class={actions}>
			<Button>Enregistrer le reste prévu</Button>
			<Button href="/budget?annee={data.year}" variant="secondary">Annuler</Button>
		</div>
	{/if}
</Form>
