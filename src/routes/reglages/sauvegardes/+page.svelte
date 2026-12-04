<script lang="ts">
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Sauvegardes" />
<SettingsNav />

<Card title="Créer et télécharger">
	<p>
		Les sauvegardes sont chiffrées avec la clé BACKUP_PASSPHRASE. Sans elle, elles sont illisibles.
	</p>
	<Form action="?/create"><div><Button>Sauvegarder maintenant</Button></div></Form>
	<ul>
		{#each data.backups as backup (backup.name)}
			<li>
				<a href="/reglages/sauvegardes/{backup.name}" download data-sveltekit-reload>
					{backup.name}
				</a>
				({Math.ceil(backup.size / 1024)} Ko)
			</li>
		{/each}
	</ul>
</Card>

<Card title="Restaurer">
	<p>Toutes les données actuelles seront remplacées. Une sauvegarde de sécurité est créée avant.</p>
	<Form action="?/restore" upload>
		<FileDrop label="Fichier de sauvegarde (.bak)" name="files" accept=".bak" required />
		<Field label="Saisissez RESTAURER pour confirmer" name="confirmation" required />
		<div><Button variant="danger">Restaurer</Button></div>
	</Form>
</Card>
