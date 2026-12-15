<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import ContractFields from '#lib/components/worktime/ContractFields.svelte';
	import { formatDate } from '#lib/domain/dates';
	import {
		contractKinds,
		conventions,
		formatDuration,
		type ContractKind,
		type Convention
	} from '#lib/domain/worktime';

	let { data, form } = $props();
</script>

<PageHeader
	back={[`/temps/${data.employee.id}`, data.employee.name]}
	title="Contrats"
	description="Un changement d’horaire ou un renouvellement est un nouveau contrat : fermez l’ancien en le retirant puis en le ressaisissant avec sa date de fin."
/>

<Card title="Contrats saisis">
	<ul class="divide-line divide-y">
		{#each data.employee.contracts as contract (contract.id)}
			<li class="flex flex-wrap items-center justify-between gap-3 py-2">
				<span>
					{contractKinds[contract.kind as ContractKind]} depuis le {formatDate(contract.startDate)}
					{contract.endDate ? `jusqu’au ${formatDate(contract.endDate)}` : ''}
					<span class="text-muted block text-sm">
						{formatDuration(contract.weeklyMinutes)} par semaine, {formatDuration(
							contract.annualMinutes
						)} par an, {contract.workDays} jours par semaine, {contract.leaveDays} jours de congés, {conventions[
							contract.convention as Convention
						]}
					</span>
				</span>
				<Confirm
					action="?/remove"
					label="Retirer"
					context="le contrat du {formatDate(contract.startDate)}"
					explanation="Les heures saisies restent ; le forfait de l’année est recalculé."
				>
					<input type="hidden" name="contract" value={contract.id} />
				</Confirm>
			</li>
		{:else}
			<li class="text-muted py-2">Aucun contrat.</li>
		{/each}
	</ul>
</Card>

<Card title="Ajouter un contrat">
	<Form action="?/add">
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<ContractFields />
		<div><Button>Ajouter le contrat</Button></div>
	</Form>
</Card>
