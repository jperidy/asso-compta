<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import {
		contractKinds,
		conventions,
		formatDays,
		formatDuration,
		type ContractKind,
		type Convention
	} from '#lib/domain/worktime';

	let { data } = $props();
	const employee = $derived(data.employee);
	const base = $derived(`/temps/personnes/${employee.id}`);
</script>

<PageHeader
	back={['/temps/personnes', 'Personnes']}
	title={employee.name}
	description={employee.active ? undefined : 'N’est plus dans l’équipe.'}
>
	<Button href="{base}/modifier">Modifier la fiche</Button>
	<Button href="/temps/{employee.id}" variant="secondary">Voir ses heures</Button>
</PageHeader>

{#snippet row(label: string, value: string, note = '')}
	<div class="grid gap-x-4 py-2 sm:grid-cols-[14rem_1fr]">
		<dt class="text-muted text-sm sm:text-base">{label}</dt>
		<dd>
			{value}
			{#if note}<span class="text-muted block text-sm">{note}</span>{/if}
		</dd>
	</div>
{/snippet}

<Card title="L’essentiel">
	<dl class="divide-line divide-y">
		{@render row('Compte dans l’application', data.account || 'Aucun')}
		{@render row('Congés restants', formatDays(data.leaveLeft), data.leaveNote)}
		{#if data.member}
			{@render row(
				'Résumé de la semaine',
				!data.member.email
					? 'Pas d’adresse e-mail'
					: data.member.summary
						? `Envoyé à ${data.member.email}`
						: 'Non reçu'
			)}
		{/if}
	</dl>
	{#if data.member}
		<div>
			<Button href="/actions/personnes/{data.member.id}" variant="secondary">
				Adresse et suivi des actions
			</Button>
		</div>
	{/if}
</Card>

<Card title="Contrats">
	<div><Button href="{base}/contrat" variant="secondary">Ajouter un contrat</Button></div>
	<ul class="divide-line divide-y">
		{#each employee.contracts as contract (contract.id)}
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
				<span class="flex flex-wrap items-center gap-2">
					<Button
						href="{base}/contrat/{contract.id}/modifier"
						variant="secondary"
						aria-label="Modifier le contrat du {formatDate(contract.startDate)}"
					>
						Modifier
					</Button>
					<Confirm
						action="?/remove"
						label="Retirer"
						context="le contrat du {formatDate(contract.startDate)}"
						explanation="Les heures saisies restent ; le forfait de l’année est recalculé."
					>
						<input type="hidden" name="contract" value={contract.id} />
					</Confirm>
				</span>
			</li>
		{:else}
			<li class="text-muted py-2">Aucun contrat.</li>
		{/each}
	</ul>
</Card>
