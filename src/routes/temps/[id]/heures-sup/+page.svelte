<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { compensations, formatDuration, sport, type Compensation } from '#lib/domain/worktime';

	let { data, form } = $props();
	const report = $derived(data.report);
</script>

<PageHeader
	back={[`/temps/${report.employee.id}?annee=${data.year}`, report.employee.name]}
	title="Heures supplémentaires"
	description="Les heures décidées au-delà du forfait. En heures modulées, la convention du sport en limite le nombre à {sport.overtimeContingentMinutes /
		60} par an."
/>

{#if report.overtimeMinutes > sport.overtimeContingentMinutes}
	<p role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">
		{formatDuration(report.overtimeMinutes)} déclarées en {data.year} : au-delà du contingent de
		{formatDuration(sport.overtimeContingentMinutes)}.
	</p>
{/if}

<Card title="Déclarées en {data.year} : {formatDuration(report.overtimeMinutes)}">
	<ul class="divide-line divide-y">
		{#each report.overtime as item (item.id)}
			<li class="flex flex-wrap items-center justify-between gap-3 py-2">
				<span>
					{formatDate(item.date)} : <strong>{formatDuration(item.minutes)}</strong>,
					{compensations[item.compensation as Compensation].toLowerCase()}
					<span class="text-muted block text-sm">
						{item.reason ? `${item.reason} - ` : ''}déclarées par {item.declaredBy}
					</span>
				</span>
				<Confirm
					action="?/remove"
					label="Retirer"
					context="la déclaration du {formatDate(item.date)}"
					explanation="Elle ne compte plus dans le forfait."
				>
					<input type="hidden" name="overtime" value={item.id} />
				</Confirm>
			</li>
		{:else}
			<li class="text-muted py-2">Aucune déclaration.</li>
		{/each}
	</ul>
</Card>

<Card title="Déclarer des heures">
	<Form action="?/add">
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<div class="grid gap-4 sm:grid-cols-3">
			<Field label="Date" name="date" type="date" required />
			<Field label="Heures" name="hours" placeholder="Ex. 3h30" required />
			<Field
				label="Contrepartie"
				name="compensation"
				options={Object.entries(compensations)}
				value="REST"
			/>
		</div>
		<Field label="Motif" name="reason" placeholder="Ex. régate du week-end" />
		<div><Button>Déclarer</Button></div>
	</Form>
</Card>
