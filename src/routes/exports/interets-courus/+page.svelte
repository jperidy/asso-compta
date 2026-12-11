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
	const total = $derived(data.rows.reduce((sum, row) => sum + row.accruedCents, 0));
</script>

<PageHeader
	title="Intérêts courus des emprunts"
	back={['/exports', 'Comptabilité']}
	description="Les intérêts gagnés par le prêteur à la fin de l’exercice, mais pas encore payés."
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
		Au {formatDate(data.year.endDate)} : charge au compte 6611 contre le compte 1688, contre-passée le
		lendemain.
	</p>
</Card>

<Card title="À comptabiliser">
	{#if data.rows.length}
		<ul class="divide-line divide-y">
			{#each data.rows as row (row.loanId)}
				<li class="flex justify-between gap-3 py-2">
					<a href="/emprunts/{row.loanId}">{row.label}</a>
					<Money cents={row.accruedCents} />
				</li>
			{/each}
		</ul>
		<p class="font-semibold">Total : <Money cents={total} /></p>
	{:else}
		<p class="text-muted">Aucun intérêt couru à cette date.</p>
	{/if}
	{#if data.posted}
		<p>Les intérêts courus de cet exercice sont comptabilisés.</p>
		{#if !data.year.closed}
			<Confirm
				action="?/cancel"
				label="Annuler les intérêts courus"
				explanation="Les écritures sont contre-passées ; vous pourrez les refaire."
			>
				<input type="hidden" name="year" value={data.year.id} />
			</Confirm>
		{/if}
	{:else if data.rows.length && !data.year.closed}
		<Form action="?/post">
			<input type="hidden" name="year" value={data.year.id} />
			<div><Button>Comptabiliser les intérêts courus</Button></div>
		</Form>
	{/if}
</Card>
