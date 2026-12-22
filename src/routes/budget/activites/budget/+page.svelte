<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();

	const back = $derived(`/budget/activites?annee=${data.year}`);
</script>

<PageHeader
	title="Budget des ventes {data.year}"
	description="Le chiffre d’affaires espéré pour chaque activité."
	back={[back, 'Regroupements de ventes']}
/>

<Card>
	{#if data.activities.length}
		<Form>
			{#each data.activities as activity (activity.name)}
				<label class="grid items-center gap-1 sm:grid-cols-[1fr_12rem] sm:gap-4">
					<span>{activity.name}</span>
					<input
						name="amount-{activity.name}"
						value={activity.amountCents === null ? '' : toDecimalString(activity.amountCents)}
						inputmode="decimal"
						class="{fullControl} text-right"
					/>
				</label>
			{/each}
			<div class="flex flex-wrap gap-2">
				<Button>Enregistrer le budget des ventes</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<p>
			Créez d’abord des activités :
			<a href="/budget/activites/comptes?annee={data.year}">regrouper les comptes</a>.
		</p>
	{/if}
</Card>
