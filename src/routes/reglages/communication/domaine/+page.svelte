<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import type { CheckStatus } from '#lib/domain/mail-domain';

	let { data, form } = $props();

	const tones = { ok: 'good', info: 'info', warning: 'warning', problem: 'bad' } as const;
	const words: Record<CheckStatus, string> = {
		ok: 'En ordre',
		info: 'À noter',
		warning: 'À améliorer',
		problem: 'À corriger'
	};
</script>

<PageHeader
	back={['/reglages/communication', 'Communication']}
	title="Contrôle du domaine d’envoi"
/>

<Card
	description="Vérifie, dans le DNS public, que le domaine des adresses d’expédition est prêt à envoyer des messages en nombre : SPF, DKIM, DMARC et réception des réponses. Rien n’est modifié."
>
	{#if !data.domains.length}
		<p>
			Aucune adresse d’expédition à contrôler. Ajoutez-en une dans
			<a href="/reglages/communication">Réglages, Communication</a>.
		</p>
	{:else}
		<p>
			Domaine{data.domains.length > 1 ? 's' : ''} contrôlé{data.domains.length > 1 ? 's' : ''} :
			{data.domains.map((d) => d.domain).join(', ')}{data.smtpHost
				? `, serveur d’envoi ${data.smtpHost}`
				: ''}.
		</p>
		{#if data.local}
			<p class="rounded-lg bg-amber-100 p-3 text-amber-900" role="status">
				Ici, les messages vont dans Mailpit, mais le contrôle interroge bien le vrai DNS.
			</p>
		{/if}
		<Form action="?/check">
			<div><Button>Lancer le contrôle</Button></div>
		</Form>
	{/if}
</Card>

{#if form?.reports}
	<div aria-live="polite" class="flex flex-col gap-4">
		{#each form.reports as report (report.domain)}
			<Card title={report.domain}>
				<p>
					<Badge tone={tones[report.status]} text={words[report.status]} />
					<span class="text-muted text-sm"> Adresses : {report.senders.join(', ')}</span>
				</p>
				<ul class="flex flex-col gap-3">
					{#each report.checks as check (check.id)}
						<li>
							<p>
								<Badge tone={tones[check.status]} text={words[check.status]} />
								<strong>{check.label}</strong>
							</p>
							<p>{check.detail}</p>
							{#if check.advice}<p class="text-muted">
									<strong>Que faire :</strong>
									{check.advice}
								</p>{/if}
						</li>
					{/each}
				</ul>
			</Card>
		{/each}
		<p class="text-muted text-sm">
			Contrôle fait le {new Date(form.checkedAt).toLocaleString('fr-FR')}. Un changement de DNS peut
			mettre quelques heures à se propager.
		</p>
	</div>
{/if}
