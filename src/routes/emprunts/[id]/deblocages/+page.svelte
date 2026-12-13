<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const loan = $derived(data.loan);
	const drawn = $derived(loan.drawdowns.reduce((sum, item) => sum + item.amountCents, 0));
</script>

<PageHeader
	back={[carry(`/emprunts/${loan.id}`), loan.label]}
	title="Déblocages du prêt"
	description="Les sommes versées par le prêteur. Sans aucune ligne, le prêt est considéré comme versé en entier."
/>

<Card title="Sommes reçues">
	{#if loan.drawdowns.length}
		<ul class="divide-line divide-y">
			{#each loan.drawdowns as item (item.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>{formatDate(item.date)} : <Money cents={item.amountCents} /></span>
					<Confirm
						action="?/remove"
						label="Retirer"
						context="le déblocage du {formatDate(item.date)}"
						explanation="Les échéances à venir sont recalculées."
					>
						<input type="hidden" name="drawdown" value={item.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
		<p><Money cents={drawn} /> reçus sur <Money cents={loan.principalCents} /> empruntés.</p>
	{:else}
		<p class="text-muted">Aucun déblocage saisi.</p>
	{/if}
</Card>

<Card title="Ajouter un déblocage">
	<Form action="?/add">
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Date du versement" name="date" type="date" required />
			<Field label="Montant reçu (€)" name="amount" format="decimal" required />
		</div>
		<div><Button>Ajouter le déblocage</Button></div>
	</Form>
</Card>
