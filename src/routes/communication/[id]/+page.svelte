<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { campaignState } from '#lib/domain/mail-labels';

	let { data } = $props();
	const c = $derived(data.campaign);
	const draft = $derived(c.state === 'DRAFT');
	const progress = $derived(
		data.stats
			? Math.round(
					((data.stats.sent + data.stats.failed + data.stats.skipped) /
						Math.max(1, data.counts.kept + data.counts.blocked)) *
						100
				)
			: 0
	);
</script>

<PageHeader back={['/communication', 'Envois']} title={c.subject || 'Message sans objet'}>
	{#if access.write}
		<Form action="?/duplicate" class="contents">
			<Button variant="secondary">Dupliquer</Button>
		</Form>
	{/if}
</PageHeader>

<p>
	<Badge tone={campaignState(c.state).tone} text={campaignState(c.state).label} />
	<span class="text-muted">Écrit par {c.author.name}</span>
</p>

{#if c.state === 'PAUSED'}
	<p class="rounded-lg bg-amber-100 p-3 text-amber-900" role="status">{c.pausedReason}</p>
{/if}

{#if draft}
	<!-- Same height for the three steps, their buttons on the bottom edge -->
	<ol class="grid gap-4 lg:grid-cols-3">
		<li class="grid">
			<Card title="1. Public">
				<p>
					<strong>{data.counts.kept} adresse{data.counts.kept > 1 ? 's' : ''}</strong>{data
						.audiences.length
						? ` dans ${data.audiences.length} audience${data.audiences.length > 1 ? 's' : ''}`
						: ''}
				</p>
				<p class="text-muted text-sm">
					{#if data.audiences.length}{data.audiences.join(', ')}.{:else}Aucune audience choisie.{/if}
					{#if data.counts.blocked}{data.counts.blocked} adresse{data.counts.blocked > 1 ? 's' : ''} écartée{data
							.counts.blocked > 1
							? 's'
							: ''} (désinscrite, douteuse ou à vérifier).{/if}
					{#if data.counts.removed}{data.counts.removed} retirée{data.counts.removed > 1 ? 's' : ''} à
						la main.{/if}
				</p>
				<p>
					{#if c.addressesReviewedAt}<Badge tone="good" text="Adresses vérifiées" />{:else}<Badge
							tone="warning"
							text="Adresses à vérifier"
						/>{/if}
				</p>
				{#if access.write}
					<div class="mt-auto flex flex-col gap-2">
						<Button variant="secondary" href="/communication/{c.id}/public">
							Choisir le public
						</Button>
						<Button variant="secondary" href="/communication/{c.id}/destinataires">
							Vérifier les adresses
						</Button>
					</div>
				{/if}
			</Card>
		</li>
		<li class="grid">
			<Card title="2. Message">
				<p><strong>{c.subject || 'Pas encore d’objet'}</strong></p>
				<p class="text-muted text-sm">
					De : {data.sender.name}{data.sender.email ? ` <${data.sender.email}>` : ''}
				</p>
				<p class="text-muted text-sm">{c.firstLine ? `« ${c.firstLine}… »` : 'Message vide.'}</p>
				{#if access.write}
					<div class="mt-auto flex flex-col gap-2">
						<Button variant="secondary" href="/communication/{c.id}/message">
							Modifier le message
						</Button>
					</div>
				{/if}
			</Card>
		</li>
		<li class="grid">
			<Card title="3. Envoi">
				<p>
					{#if data.test.state === 'fresh'}<Badge
							tone="good"
							text="Test fait, message inchangé depuis"
						/>
					{:else if data.test.state === 'stale'}<Badge
							tone="warning"
							text="Test à refaire : le message a changé"
						/>
					{:else}<Badge tone="neutral" text="Aucun test envoyé" />{/if}
				</p>
				{#if data.check}
					{#if data.check.stops.length}
						<ul class="list-disc pl-5 text-sm">
							{#each data.check.stops as stop (stop)}<li>{stop}</li>{/each}
						</ul>
					{:else}
						<p class="text-sm">Tout est prêt.</p>
					{/if}
				{/if}
				{#if access.write}
					<div class="mt-auto flex flex-col gap-2">
						<Button variant="secondary" href="/communication/{c.id}/test">Envoyer un test</Button>
						<Button href="/communication/{c.id}/envoyer">Envoyer…</Button>
					</div>
				{/if}
			</Card>
		</li>
	</ol>
	{#if access.write}
		<Confirm
			label="Supprimer le brouillon"
			explanation="Le brouillon et sa liste d’adresses seront supprimés."
			action="?/remove"
		/>
	{/if}
{:else if data.stats}
	<Card title="Suivi de l’envoi">
		<div
			class="bg-slate-200 h-3 w-full overflow-hidden rounded-full"
			role="progressbar"
			aria-valuenow={progress}
			aria-valuemin="0"
			aria-valuemax="100"
			aria-label="Avancement de l’envoi"
		>
			<div class="bg-primary h-full" style="width: {progress}%"></div>
		</div>
		<ul class="grid gap-3 sm:grid-cols-5">
			{#each [['Envoyés', data.stats.sent], ['En attente', data.stats.pending], ['Refusés', data.stats.failed], ['Non envoyés', data.stats.skipped], ['Désinscrits depuis', data.stats.unsubscribed]] as [label, n] (label)}
				<li>
					<p class="text-muted text-sm">{label}</p>
					<p class="text-2xl font-bold">{n}</p>
				</li>
			{/each}
		</ul>
		{#if c.state === 'SENDING' && !data.cron}
			<p class="text-sm">
				Sans tâche planifiée sur l’hébergeur, l’envoi avance quand cette page est ouverte :
				laissez-la ouverte ou actualisez-la.
			</p>
		{/if}
		{#if access.write && (c.state === 'SENDING' || c.state === 'PAUSED')}
			<div class="flex flex-wrap gap-2">
				{#if c.state === 'SENDING'}<Form action="?/pause" class="contents">
						<Button variant="secondary">Suspendre</Button>
					</Form>{/if}
				{#if c.state === 'PAUSED'}<Form action="?/resume" class="flex flex-wrap items-end gap-3">
						{#if data.password}<Field
								label="Votre mot de passe"
								name="password"
								type="password"
								autocomplete="current-password"
								required
							/>{/if}
						<Button>Reprendre</Button>
					</Form>{/if}
				<Confirm
					label="Annuler l’envoi"
					explanation="Les messages qui ne sont pas encore partis ne partiront pas."
					action="?/cancel"
				/>
			</div>
		{/if}
	</Card>
	{#if data.errors.length}
		<Card title="Messages refusés">
			<ul class="list-disc pl-5">
				{#each data.errors as e (e.id)}<li>{e.email} : {e.reason}</li>{/each}
			</ul>
			<p><a href="/communication/adresses?filtre=error">Voir les adresses en erreur</a></p>
		</Card>
	{/if}
	<p><a href="/communication/{c.id}/destinataires">Voir la liste des destinataires</a></p>
{/if}
