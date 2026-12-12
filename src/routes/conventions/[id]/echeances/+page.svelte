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
	const agreement = $derived(data.agreement);
	const planned = $derived(agreement.instalments.reduce((sum, i) => sum + i.amountCents, 0));
</script>

<PageHeader
	back={[carry(`/conventions/${agreement.id}`), agreement.title]}
	title="Échéancier de la convention"
	description="Les versements que la convention prévoit, pour les comparer à ce que la banque a reçu."
/>

<Card title="Versements prévus">
	{#if agreement.instalments.length}
		<ul class="divide-line divide-y">
			{#each agreement.instalments as item (item.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(item.dueDate)} - <Money cents={item.amountCents} />{item.label
							? ` - ${item.label}`
							: ''}
					</span>
					<Confirm
						action="?/remove"
						label="Retirer"
						context="le versement du {formatDate(item.dueDate)}"
						explanation="Ce versement disparaît de l’échéancier."
					>
						<input type="hidden" name="instalment" value={item.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
		<p>
			Total prévu : <Money cents={planned} />.
			{#if agreement.amountCents && planned !== agreement.amountCents}
				La convention indique <Money cents={agreement.amountCents} />.
			{/if}
		</p>
	{:else}
		<p class="text-muted">Aucun versement prévu.</p>
	{/if}
</Card>

<Card title="Ajouter un versement">
	<Form action="?/add">
		<div class="grid gap-4 sm:grid-cols-3">
			<Field label="Date prévue" name="dueDate" type="date" required />
			<Field label="Montant (€)" name="amount" format="decimal" required />
			<Field label="Précision" name="label" placeholder="Ex. acompte de 50 %, solde" />
		</div>
		<div><Button>Ajouter au calendrier</Button></div>
	</Form>
</Card>
