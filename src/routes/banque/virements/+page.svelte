<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/banque', 'Banque']}
	title="Virements entre vos comptes"
	description="Un débit sur un compte et un crédit du même montant sur un autre, à un ou deux jours d’écart : c’est un virement, sans pièce à fournir."
/>

<Card>
	{#if data.pairs.length === 0}
		<p>Aucun virement entre vos comptes n’attend d’être classé.</p>
	{:else}
		<Form>
			<ul class="flex flex-col gap-3">
				{#each data.pairs as pair (pair.debit.id)}
					<li>
						<label class="flex items-start gap-3">
							<input
								type="checkbox"
								name="pair"
								value="{pair.debit.id}-{pair.credit.id}"
								checked
								disabled={!write}
							/>
							<span>
								<Money cents={Math.abs(pair.debit.amountCents)} /> de
								<strong>{pair.debit.account}</strong> ({formatDate(pair.debit.date)}) vers
								<strong>{pair.credit.account}</strong> ({formatDate(pair.credit.date)})
								<span class="text-muted block text-sm">
									{pair.debit.label} · {pair.credit.label}
								</span>
							</span>
						</label>
					</li>
				{/each}
			</ul>
			{#if write}<div><Button>Classer les virements cochés</Button></div>{/if}
		</Form>
	{/if}
</Card>
