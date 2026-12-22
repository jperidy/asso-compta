<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
	title="Chèques en main"
	description="Un chèque reçu reste en main jusqu’à sa remise en banque. Cochez ceux déposés ensemble : la remise se rapproche ensuite d’une seule ligne du relevé."
/>

<Card>
	{#if data.cheques.length === 0}
		<p>Aucun chèque en main.</p>
	{:else}
		<Form>
			<ul class="flex flex-col gap-3">
				{#each data.cheques as cheque (cheque.id)}
					<li>
						<label class="flex items-start gap-3">
							<input type="checkbox" name="payment" value={cheque.id} disabled={!write} />
							<span>
								<Money cents={cheque.amountCents} /> · {cheque.client}
								{cheque.document} · reçu le {formatDate(cheque.date)}
								{#if cheque.reference}<span class="text-muted">({cheque.reference})</span>{/if}
							</span>
						</label>
					</li>
				{/each}
			</ul>
			{#if write}
				<Field
					label="Date de la remise"
					name="depositDate"
					type="date"
					value={data.today}
					required
				/>
				<div><Button>Enregistrer la remise</Button></div>
			{/if}
		</Form>
	{/if}
</Card>
