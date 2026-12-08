<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatMoment, hasFailed } from '#lib/domain/backup-status';
	import { settingsGroups } from '#lib/domain/settings';

	let { data } = $props();

	// What deserves attention, shown on the matching entry
	const states = $derived<Record<string, [tone: 'good' | 'warning' | 'bad', text: string]>>({
		'/reglages/email': data.mailReady ? ['good', 'Configuré'] : ['warning', 'À configurer'],
		'/reglages/sauvegardes': hasFailed(data.backup)
			? ['bad', 'En échec']
			: data.backup.succeededAt
				? ['good', 'À jour']
				: ['warning', 'Aucune']
	});
</script>

<PageHeader title="Réglages" />

{#if data.run && data.run.state !== 'done'}
	<p>
		<a href="/reglages/mise-a-jour">
			{data.run.state === 'running'
				? `Mise à jour vers la version ${data.run.to} en cours`
				: `La mise à jour vers la version ${data.run.to} a échoué`}
		</a>
	</p>
{/if}

{#if data.outdated && data.latest && data.run?.state !== 'running'}
	<Card title="La version {data.latest.version} est disponible">
		<p>
			Vous utilisez la version {data.version}.
			<a href={data.latest.url} target="_blank" rel="noreferrer">
				Voir ce qui change (nouvel onglet)
			</a>
		</p>
		{#if data.selfUpdate}
			<div><Button href="/reglages/mise-a-jour">Mettre à jour</Button></div>
		{:else}
			<p>
				Avant de mettre à jour, créez et téléchargez une <a href="/reglages/sauvegardes">
					sauvegarde
				</a>.
			</p>
			{#if data.commands}
				<p>Puis, dans le terminal du serveur (SSH) :</p>
				<pre class="bg-surface overflow-x-auto rounded-lg p-3 text-sm">{data.commands}</pre>
			{:else}
				<p>La marche à suivre est dans la documentation du projet, « Mettre à jour ».</p>
			{/if}
		{/if}
	</Card>
{/if}

{#each settingsGroups as group (group.title)}
	<section class="flex flex-col gap-3">
		<h2>{group.title}</h2>
		<ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
			{#each group.pages as entry (entry.href)}
				<li>
					<a
						href={entry.href}
						class="border-line shadow-card hover:border-primary flex h-full flex-col items-start gap-1 rounded-2xl border bg-white p-4 transition"
					>
						<span class="text-primary-dark font-semibold">{entry.label}</span>
						<span class="text-muted text-sm">{entry.about}</span>
						{#if states[entry.href]}
							<Badge tone={states[entry.href]![0]} text={states[entry.href]![1]} />
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/each}

<p class="text-muted text-sm">
	Version {data.version}.
	{#if data.backup.succeededAt}Dernière sauvegarde le {formatMoment(data.backup.succeededAt)}.{/if}
	{#if data.latest && !data.outdated}L’application est à jour.{/if}
	{#if !data.latest}Les nouvelles versions n’ont pas pu être vérifiées.{/if}
</p>

{#if data.canCheck}
	<Form action="?/check" class="flex">
		<Button variant="secondary">Vérifier les mises à jour</Button>
	</Form>
{/if}
