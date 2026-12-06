<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { data, form } = $props();
	const total = (items: { amountCents: number }[]) =>
		items.reduce((sum, item) => sum + item.amountCents, 0);
</script>

<PageHeader
	title="Régularisations de clôture"
	back={['/exports', 'Comptabilité']}
	description="Ce qui a été facturé et encaissé sur l’exercice mais qui concerne l’exercice suivant."
/>

{#if form && 'done' in form}<p role="status">{form.done}</p>{/if}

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
		Du {formatDate(data.year.startDate)} au {formatDate(data.year.endDate)}. Chaque écriture est
		datée de la fin de l’exercice et contre-passée le lendemain. Les produits constatés d’avance
		vont au compte 487 et les bons cadeaux non utilisés au compte 419.
	</p>
	<p class="text-muted">
		Ces traitements n’ont pas été validés par un expert-comptable : faites-les relire avant la
		clôture.
	</p>
</Card>

{#if data.posted}
	<Card title="Régularisations comptabilisées">
		<p>Les écritures de cet exercice sont posées.</p>
		<Confirm
			label="Annuler les régularisations"
			explanation="Les écritures et leur extourne sont contre-passées ; vous pourrez recommencer."
			action="?/cancel"
		>
			<input type="hidden" name="year" value={data.year.id} />
		</Confirm>
	</Card>
{:else}
	<Form action="?/post">
		<input type="hidden" name="year" value={data.year.id} />
		<Card
			title="Produits constatés d’avance"
			description="Encaissé sur l’exercice pour une prestation qui commence après la clôture, ou qui la chevauche."
		>
			{#if data.prepaid.length === 0}
				<p class="text-muted">Aucune ligne.</p>
			{:else}
				<p>Total : <Money cents={total(data.prepaid)} /></p>
				<ul class="flex flex-col gap-1">
					{#each data.prepaid as item (item.key)}
						<li>
							<label class="flex gap-2">
								<input type="checkbox" name="key" value={item.key} checked />
								<span>
									{item.reference}
									{item.customer} : {item.designation} ({item.note}),
									<Money cents={item.amountCents} />, compte {item.accountCode}
								</span>
							</label>
						</li>
					{/each}
				</ul>
			{/if}
			{#if data.notPaidYet}
				<p class="text-muted">
					{data.notPaidYet} lignes pour une prestation à venir ne sont pas encaissées : elles ne sont
					pas régularisées.
				</p>
			{/if}
		</Card>
		<Card
			title="Bons cadeaux vendus"
			description="Cochez ceux qui ne sont pas encore utilisés à la clôture."
		>
			{#if data.vouchers.length === 0}
				<p class="text-muted">Aucun bon cadeau vendu sur cet exercice.</p>
			{:else}
				<ul class="flex flex-col gap-1">
					{#each data.vouchers as item (item.key)}
						<li>
							<label class="flex gap-2">
								<input type="checkbox" name="key" value={item.key} />
								<span>
									{item.reference}
									{item.customer} : {item.designation},
									<Money cents={item.amountCents} />, compte {item.accountCode}
								</span>
							</label>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
		<div><Button>Comptabiliser les régularisations</Button></div>
	</Form>
{/if}
