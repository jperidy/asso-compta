<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatMoment } from '#lib/domain/backup-status';

	let { data } = $props();
	const run = $derived(data.run);
	const running = $derived(run?.state === 'running');
	const mounted = useMounted();
	let log = $derived(run?.log ?? '');

	// The application restarts meanwhile: a request that fails is simply asked again
	$effect(() => {
		if (!running) return;
		const timer = setInterval(async () => {
			try {
				const answer = await fetch('/reglages/mise-a-jour/etat');
				if (!answer.ok) return;
				const latest = await answer.json();
				if (latest.state !== 'running') location.reload();
				// A version installed meanwhile may not send the log
				else log = latest.log ?? log;
			} catch {
				// Restarting
			}
		}, 3000);
		return () => clearInterval(timer);
	});
</script>

<PageHeader back={['/reglages', 'Réglages']} title="Mise à jour" />

{#if run && running}
	<Card title="Installation de la version {run.to} en cours">
		<p role="status">
			Elle prend quelques minutes. L’application redémarre : patientez sans relancer la mise à jour.
		</p>
		{#if mounted.current}
			<p class="text-muted">Cette page s’actualise toute seule.</p>
		{:else}
			<div>
				<Button href="/reglages/mise-a-jour" variant="secondary">Actualiser</Button>
			</div>
		{/if}
		{#if log}<pre class="bg-surface overflow-x-auto rounded-lg p-3 text-sm">{log}</pre>{/if}
	</Card>
{:else}
	{#if run?.state === 'failed'}
		<Card title="La mise à jour vers la version {run.to} a échoué">
			<p>
				Vous utilisez la version {data.version}. Le script remet l’ancien code en cas d’échec, mais
				pas la base : vérifiez que l’application fonctionne.
			</p>
			{#if run.log}<pre
					class="bg-surface overflow-x-auto rounded-lg p-3 text-sm">{run.log}</pre>{/if}
			{#if data.commands}
				<p>Dans le terminal du serveur (SSH), les commandes affichent le détail :</p>
				<pre class="bg-surface overflow-x-auto rounded-lg p-3 text-sm">{data.commands}</pre>
			{/if}
		</Card>
	{:else if run?.state === 'done'}
		<Card title="Version {run.to} installée">
			<p>Mise à jour lancée le {formatMoment(run.startedAt)}, depuis la version {run.from}.</p>
		</Card>
	{/if}

	{#if data.release && data.supported}
		<Card title="Installer la version {data.release.version}">
			<p>
				Vous utilisez la version {data.version}.
				<a href={data.release.url} target="_blank" rel="noreferrer">
					Voir ce qui change (nouvel onglet)
				</a>
			</p>
			<p>
				La base et les fichiers sont d’abord copiés sur le serveur. Pour garder aussi une copie chez
				vous, <a href="/reglages/sauvegardes">téléchargez une sauvegarde</a>.
			</p>
			<p>L’application est indisponible quelques instants : prévenez les autres utilisateurs.</p>
			<Form action="?/start">
				<Field
					label="Votre mot de passe"
					name="password"
					type="password"
					autocomplete="current-password"
					required
				/>
				<div class={actions}>
					<Button>Mettre à jour</Button>
					<Button href="/reglages" variant="secondary">Annuler</Button>
				</div>
			</Form>
		</Card>
	{:else if data.release}
		<Card title="La version {data.release.version} est disponible">
			<p>Cette installation ne peut pas se mettre à jour seule.</p>
		</Card>
	{:else if run?.state !== 'done'}
		<Card>
			<p>Vous utilisez la version {data.version}. Aucune nouvelle version n’est annoncée.</p>
		</Card>
	{/if}
{/if}
