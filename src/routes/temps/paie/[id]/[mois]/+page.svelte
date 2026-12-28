<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { payrollReminders } from '#lib/domain/payroll';

	let { data } = $props();
	const sheet = $derived(data.sheet);
	const base = $derived(`/temps/paie/${sheet.employee.id}/${sheet.month}`);
	const reminders = $derived(sheet.closedOn ? [] : payrollReminders(sheet.lines));
	const noticeClass = 'rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950';
</script>

<PageHeader
	back={[`/temps/paie?mois=${sheet.month}`, 'Fiches navettes']}
	title="{sheet.employee.name}, {sheet.title.toLowerCase()}"
	description={sheet.closedOn
		? `Validée le ${formatDate(sheet.closedOn)}${sheet.closedBy ? ` par ${sheet.closedBy}` : ''}. Transmettez le PDF au cabinet comptable.`
		: 'Brouillon : vérifiez, validez, puis transmettez le PDF au cabinet comptable.'}
>
	{#if sheet.closedOn}
		<Button href="{base}/pdf" download>Télécharger la fiche (PDF)</Button>
		<Confirm
			action="?/reopen"
			label="Reprendre la fiche"
			context={sheet.title}
			explanation="Elle redevient modifiable et ne garde plus ce qui avait été validé. Si vous l’aviez déjà transmise, il faudra transmettre la nouvelle."
		/>
	{:else}
		<Form action="?/close" class="contents"><Button>Valider la fiche</Button></Form>
		<Button href="{base}/modifier" variant="secondary">Primes, acompte, frais, observations</Button>
		<Button href="{base}/pdf" variant="secondary" download>Voir le brouillon (PDF)</Button>
	{/if}
</PageHeader>

{#if sheet.missing}
	<p class={noticeClass}>
		{sheet.missing} journée(s) passée(s) sans heures saisies : la fiche compte les heures prévues.
		<a href="/temps/{sheet.employee.id}?vue=mois&mois={sheet.month}">Compléter le calendrier</a>
	</p>
{/if}
{#if sheet.planned && !sheet.closedOn}
	<p class={noticeClass}>
		{sheet.planned} journée(s) à venir ce mois-ci sont comptées comme prévu. Si elles changent après la
		validation, la fiche du mois suivant le dira.
	</p>
{/if}
{#if reminders.length}
	<div class={noticeClass}>
		<p>À préciser au cabinet, dans les <a href="{base}/modifier">observations</a> :</p>
		<ul class="list-disc pl-5">
			{#each reminders as reminder (reminder)}<li>{reminder}</li>{/each}
		</ul>
	</div>
{/if}
{#if sheet.changes.length}
	<div class={noticeClass}>
		<p>Changé depuis la validation, repris sur la fiche du mois suivant :</p>
		<ul class="list-disc pl-5">
			{#each sheet.changes as change (change)}<li>{change}</li>{/each}
		</ul>
	</div>
{/if}

<Card title="Éléments de paie">
	<dl class="divide-line divide-y">
		{#each sheet.lines as line, index (index)}
			<div class="grid gap-x-4 py-2 sm:grid-cols-[18rem_1fr]">
				<dt class="text-muted text-sm sm:text-base">{line.label}</dt>
				<dd class="whitespace-pre-line">{line.value}</dd>
			</div>
		{/each}
	</dl>
</Card>
