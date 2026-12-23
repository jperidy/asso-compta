<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { form } = $props();
	const report = $derived(form?.report);
	const problems = $derived(
		report
			? report.missing.length +
					report.orphans.length +
					report.corrupted.length +
					report.unreadable.length
			: 0
	);
</script>

<PageHeader
	title="Contrôle des fichiers"
	description="Compare les justificatifs et photos rangés dans le stockage avec ce que l’application en sait."
/>

<Card
	title="Lancer le contrôle"
	description="Cherche les fichiers perdus, ceux que plus rien ne réclame, et ceux dont le contenu a changé depuis leur dépôt. Sur le disque du serveur tous les contenus sont relus ; sur un stockage distant (S3, Drive), seuls 50 contenus tirés au hasard le sont, pour que le contrôle reste court."
>
	<Form action="?/check">
		<div class={actions}>
			<Button>Contrôler les fichiers</Button>
			<Button variant="secondary" href="/reglages/controles">Retour aux contrôles</Button>
		</div>
	</Form>
</Card>

{#if report}
	<div role="status" class="flex flex-col gap-4">
		{#if form?.message}<p class="font-medium">{form.message}</p>{/if}
		<Card title={problems === 0 ? 'Tout est en ordre' : 'À regarder'}>
			<p class="text-sm">
				{report.referenced} fiche(s) pointent vers un fichier, {report.stored} fichier(s) dans le stockage,
				{report.verified} contenu(s) relu(s){report.sampled ? ' (un échantillon)' : ''}.
			</p>
		</Card>

		{#if report.missing.length}
			<Card
				title="Fichiers perdus ({report.missing.length})"
				description="La fiche existe, mais son fichier n’est plus dans le stockage. Remettez-le depuis une sauvegarde complète ou redéposez le justificatif."
			>
				<Badge tone="bad" text="Anomalie" />
				<ul class="list-disc pl-5 text-sm">
					{#each report.missing as file (file.id)}<li>{file.fileName} (pièce {file.id})</li>{/each}
				</ul>
			</Card>
		{/if}

		{#if report.corrupted.length}
			<Card
				title="Contenu modifié ({report.corrupted.length})"
				description="Le fichier n’est plus celui qui a été déposé. Redéposez le justificatif d’origine."
			>
				<Badge tone="bad" text="Anomalie" />
				<ul class="list-disc pl-5 text-sm">
					{#each report.corrupted as file (file.id)}
						<li>
							<a href="/pieces/{file.id}" class="underline">{file.fileName}</a> (pièce {file.id})
						</li>
					{/each}
				</ul>
			</Card>
		{/if}

		{#if report.unreadable.length}
			<Card
				title="Fichiers illisibles ({report.unreadable.length})"
				description="Le stockage n’a pas répondu pour ces fichiers. Relancez le contrôle ; s’il persiste, vérifiez le stockage."
			>
				<Badge tone="warning" text="À surveiller" />
				<ul class="list-disc pl-5 text-sm">
					{#each report.unreadable as file (file.id)}<li>
							{file.fileName} (pièce {file.id})
						</li>{/each}
				</ul>
			</Card>
		{/if}

		{#if report.orphans.length}
			<Card
				title="Fichiers que plus rien ne réclame ({report.orphans.length})"
				description="Restes de justificatifs retirés. Ils ne servent à rien mais ne gênent pas."
			>
				<Badge tone="warning" text="À surveiller" />
				<ul class="list-disc pl-5 text-sm break-all">
					{#each report.orphans as key (key)}<li>{key}</li>{/each}
				</ul>
				{#if report.canSetAside}
					<Form action="?/aside">
						<div>
							<Button variant="secondary">Mettre de côté ces fichiers</Button>
						</div>
					</Form>
					<p class="text-muted text-sm">
						Rien n’est effacé : les fichiers déposés depuis moins d’une heure restent en place, les
						autres vont dans le dossier « orphans » à côté des fichiers, que vous pourrez vider à la
						main.
					</p>
				{:else}
					<p class="text-muted text-sm">
						Sur un stockage distant, la mise de côté se fait depuis le service de stockage lui-même.
					</p>
				{/if}
			</Card>
		{/if}
	</div>
{/if}
