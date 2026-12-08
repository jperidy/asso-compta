<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { backupMoment, formatMoment, hasFailed } from '#lib/domain/backup-status';

	let { data } = $props();

	const shown = 5;
</script>

<PageHeader
	title="Sauvegardes"
	description="Une sauvegarde est faite automatiquement chaque jour où l’application est utilisée."
/>

{#if hasFailed(data.status)}
	<p role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">
		La sauvegarde du {formatMoment(data.status.failedAt!)} a échoué. Vérifiez BACKUP_PASSPHRASE et le
		stockage des fichiers, puis relancez-la.
	</p>
{/if}

{#snippet entry(backup: { name: string; size: number })}
	<li class="flex flex-wrap items-center justify-between gap-2 py-2">
		<span>{backupMoment(backup.name)}</span>
		<span class="flex items-center gap-4">
			<span class="text-muted text-sm tabular-nums">{Math.ceil(backup.size / 1024)} Ko</span>
			<a
				href="/reglages/sauvegardes/{backup.name}"
				download
				data-sveltekit-reload
				aria-label="Télécharger la sauvegarde du {backupMoment(backup.name)}"
			>
				Télécharger
			</a>
		</span>
	</li>
{/snippet}

<Card
	title="Vos sauvegardes"
	description="Téléchargez-en une de temps en temps et rangez-la ailleurs que sur le serveur. Elles sont chiffrées avec la clé BACKUP_PASSPHRASE : sans elle, elles sont illisibles."
>
	<Form action="?/create"><div><Button>Sauvegarder maintenant</Button></div></Form>
	{#if data.backups.length}
		<ul class="divide-line divide-y">
			{#each data.backups.slice(0, shown) as backup (backup.name)}
				{@render entry(backup)}
			{/each}
		</ul>
		{#if data.backups.length > shown}
			<details>
				<summary class="cursor-pointer font-medium">
					Plus anciennes ({data.backups.length - shown})
				</summary>
				<ul class="divide-line divide-y">
					{#each data.backups.slice(shown) as backup (backup.name)}
						{@render entry(backup)}
					{/each}
				</ul>
			</details>
		{/if}
	{:else}
		<p class="text-muted">Aucune sauvegarde pour le moment.</p>
	{/if}
</Card>

<Card
	title="Restaurer"
	description="Les données actuelles sont remplacées par celles du fichier. Une sauvegarde de sécurité est créée avant."
>
	<Form action="?/restore" upload>
		<FileDrop label="Fichier de sauvegarde (.bak)" name="files" accept=".bak" required />
		<label class="flex gap-3">
			<input type="checkbox" name="keepAccounts" checked />
			<span>
				<span class="font-medium">Garder les comptes actuels</span><br />
				<span class="text-muted text-sm">
					Les identifiants et les droits restent ceux d’aujourd’hui. Décochez pour reprendre aussi
					les comptes du fichier, par exemple après la perte du serveur.
				</span>
			</span>
		</label>
		<Field label="Saisissez RESTAURER pour confirmer" name="confirmation" required />
		<div><Button variant="danger">Restaurer</Button></div>
	</Form>
</Card>
