<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { canWrite } from '#lib/domain/permissions';
	import Attachments from '#lib/components/Attachments.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { agreementKinds, agreementStates, agreementTones } from '#lib/domain/agreements';
	import { formatDate } from '#lib/domain/dates';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const agreement = $derived(data.agreement);
	const write = $derived(canWrite(data.user?.role));
	const base = $derived(`/conventions/${agreement.id}`);
	const left = $derived(Math.max(0, agreement.amountCents - data.settledCents));
</script>

<PageHeader
	back={origin() ? [origin()!, originLabel(origin()!)] : ['/conventions', 'Conventions']}
	title={agreement.title}
>
	{#if write}
		<Button href={carry(`${base}/modifier`)} variant="secondary">Modifier la convention</Button>
	{/if}
</PageHeader>

<Card>
	<p>
		<Badge tone={agreementTones[data.state]} text={agreementStates[data.state]} />
		{agreementKinds[agreement.kind]}{agreement.reference ? ` · ${agreement.reference}` : ''}
	</p>
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		{#if agreement.contact}
			<div>
				<dt class="text-muted text-sm">Organisme</dt>
				<dd><a href="/contacts/{agreement.contact.id}">{agreement.contact.name}</a></dd>
			</div>
		{/if}
		{#if agreement.funder}
			<div>
				<dt class="text-muted text-sm">Financeur du budget</dt>
				<dd>{agreement.funder.name}</dd>
			</div>
		{/if}
		<div>
			<dt class="text-muted text-sm">Signature</dt>
			<dd>{agreement.signedDate ? formatDate(agreement.signedDate) : 'Pas encore signée'}</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Application</dt>
			<dd>
				{#if agreement.startDate || agreement.endDate}
					du {agreement.startDate ? formatDate(agreement.startDate) : '…'} au
					{agreement.endDate ? formatDate(agreement.endDate) : '…'}
				{:else}
					Dates non précisées
				{/if}
			</dd>
		</div>
		{#if agreement.inKindCents}
			<div>
				<dt class="text-muted text-sm">Contributions en nature</dt>
				<dd><Money cents={agreement.inKindCents} /></dd>
			</div>
		{/if}
		{#if agreement.settledDate}
			<div>
				<dt class="text-muted text-sm">Soldée le</dt>
				<dd>{formatDate(agreement.settledDate)}</dd>
			</div>
		{/if}
		{#if agreement.reportSentDate}
			<div>
				<dt class="text-muted text-sm">Compte rendu remis le</dt>
				<dd>{formatDate(agreement.reportSentDate)}</dd>
			</div>
		{/if}
		{#if agreement.reportDueDate}
			<div>
				<dt class="text-muted text-sm">Compte rendu à remettre avant le</dt>
				<dd>{formatDate(agreement.reportDueDate)}</dd>
			</div>
		{/if}
	</dl>
	{#if agreement.notes}<p class="whitespace-pre-line">{agreement.notes}</p>{/if}
	{#each data.reminders as reminder (reminder.text + reminder.date)}
		<p class={reminder.late ? 'font-medium text-red-800' : 'font-medium'}>
			{reminder.text} : {formatDate(reminder.date)}{reminder.late ? ' (dépassé)' : ''}
		</p>
	{/each}
</Card>

<Card
	title={agreement.incoming ? 'Argent reçu' : 'Argent versé'}
	description="Les opérations bancaires rattachées à la convention. Rien n’est comptabilisé ici : l’opération garde son classement."
>
	{#if agreement.amountCents}
		<p>
			<Money cents={data.settledCents} /> sur <Money cents={agreement.amountCents} /> prévus
			{#if left}- il reste <Money cents={left} />{:else}- la convention est soldée{/if}.
		</p>
	{:else if data.settledCents}
		<p><Money cents={data.settledCents} /> au total.</p>
	{/if}
	{#if agreement.transactions.length}
		<ul class="divide-line divide-y">
			{#each agreement.transactions as line (line.id)}
				<li class="py-2">
					<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a>
					- <Money cents={Math.abs(line.amountCents)} />
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune opération bancaire rattachée.</p>
	{/if}
	{#if agreement.instalments.length}
		<h3 class="font-medium">Échéancier</h3>
		<ul class="list-disc pl-5">
			{#each agreement.instalments as item (item.id)}
				<li>
					{formatDate(item.dueDate)} - <Money cents={item.amountCents} />{item.label
						? ` - ${item.label}`
						: ''}
				</li>
			{/each}
		</ul>
	{/if}
	{#if write && !agreement.cancelledAt}
		<div class={actions}>
			<Button href={carry(`${base}/operations`)} variant="secondary">
				{agreement.transactions.length ? 'Gérer les opérations' : 'Rattacher une opération'}
			</Button>
			<Button href={carry(`${base}/echeances`)} variant="secondary">Gérer l’échéancier</Button>
			<Button href={carry(`${base}/solder`)} variant="secondary">
				{agreement.settledDate ? 'Rouvrir la convention' : 'Solder la convention'}
			</Button>
			{#if agreement.funder}
				<Form action="?/recognise">
					<Button variant="secondary">Rattacher les opérations de {agreement.funder.name}</Button>
				</Form>
			{/if}
		</div>
	{/if}
</Card>

<Card
	title="Documents"
	description="La convention signée, ses avenants, les courriers du financeur."
>
	<Attachments attachments={agreement.attachments} readonly empty="Aucun document." />
	{#if write}
		<div>
			<Button href={carry(`${base}/documents`)} variant="secondary">Gérer les documents</Button>
		</div>
	{/if}
</Card>
