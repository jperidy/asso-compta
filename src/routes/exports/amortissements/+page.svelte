<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const total = $derived(data.accounts.reduce((sum, account) => sum + account.yearCents, 0));
</script>

<PageHeader
	title="Dotations aux amortissements"
	back={['/exports', 'Comptabilité']}
	description="L’usure du matériel de l’inventaire, passée en charge à la fin de l’exercice."
/>

<Card title="Exercice {data.year.label}">
	<FilterForm>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Exercice</span>
			<select name="exercice" class={fullControl}>
				{#each data.years as year (year.id)}
					<option value={year.id} selected={year.id === data.year.id}>{year.label}</option>
				{/each}
			</select>
		</label>
	</FilterForm>
	<p>
		Du {formatDate(data.year.startDate)} au {formatDate(data.year.endDate)}. Une seule écriture,
		datée de la fin de l’exercice : charge au compte 6811, amortissements au compte 28 de chaque
		catégorie d’immobilisation. Elle n’est pas contre-passée à l’ouverture.
	</p>
</Card>

{#if data.withoutAccount}
	<p role="status">
		{data.withoutAccount} valeur(s) de l’inventaire n’ont pas de compte d’immobilisation : elles ne sont
		pas proposées.
	</p>
{/if}

<Card title="À comptabiliser">
	{#if data.accounts.length}
		<ul class="divide-line divide-y">
			{#each data.accounts as account (account.assetCode)}
				<li class="flex justify-between gap-3 py-2">
					<span>
						Immobilisations {account.assetCode} → amortissements {account.depreciationCode}
					</span>
					<Money cents={account.yearCents} />
				</li>
			{/each}
		</ul>
		<p class="font-semibold">Total des dotations : <Money cents={total} /></p>
	{:else}
		<p class="text-muted">Aucune dotation pour cet exercice.</p>
	{/if}
	{#if data.posted}
		<p>Les dotations de cet exercice sont comptabilisées.</p>
		{#if !data.year.closed}
			<Confirm
				action="?/cancel"
				label="Annuler les dotations"
				explanation="L’écriture est contre-passée ; vous pourrez la refaire."
			>
				<input type="hidden" name="year" value={data.year.id} />
			</Confirm>
		{/if}
	{:else if data.accounts.length && !data.year.closed}
		<Form action="?/post">
			<input type="hidden" name="year" value={data.year.id} />
			<div><Button>Comptabiliser les dotations</Button></div>
		</Form>
	{/if}
</Card>
