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
	const planned = $derived(loan.instalments.reduce((sum, item) => sum + item.principalCents, 0));
</script>

<PageHeader
	back={[carry(`/emprunts/${loan.id}`), loan.label]}
	title="Échéances de l’emprunt"
	description="Les lignes du tableau d’amortissement donné par le prêteur."
/>

{#if loan.durationMonths}
	<Card
		title="Calculer l’échéancier"
		description="D’après le taux, la durée et les déblocages. Les échéances passées restent telles qu’elles sont ; celles à venir sont remplacées."
	>
		<Form action="?/compute"><div><Button>Calculer les échéances à venir</Button></div></Form>
	</Card>
{/if}

<Card title="Échéances saisies">
	{#if loan.instalments.length}
		<ul class="divide-line divide-y">
			{#each loan.instalments as item (item.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(item.dueDate)} - capital <Money cents={item.principalCents} />, intérêts
						<Money cents={item.interestCents} />
					</span>
					<Confirm
						action="?/remove"
						label="Retirer"
						context="l’échéance du {formatDate(item.dueDate)}"
						explanation="Cette échéance disparaît du tableau."
					>
						<input type="hidden" name="instalment" value={item.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
		<p>
			Capital remboursé sur le tableau : <Money cents={planned} /> sur
			<Money cents={loan.principalCents} /> empruntés.
		</p>
	{:else}
		<p class="text-muted">Aucune échéance saisie.</p>
	{/if}
</Card>

<Card title="Ajouter une échéance">
	<Form action="?/add">
		<div class="grid gap-4 sm:grid-cols-3">
			<Field label="Date de l’échéance" name="dueDate" type="date" required />
			<Field label="Capital remboursé (€)" name="principal" format="decimal" />
			<Field label="Intérêts (€)" name="interest" format="decimal" />
		</div>
		<div><Button>Ajouter l’échéance</Button></div>
	</Form>
</Card>
