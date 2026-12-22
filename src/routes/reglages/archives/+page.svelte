<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader title="Copie des années passées" />

<Card
	title="Copier les années passées"
	description="Copie les dépenses, lignes de banque, ventes, encaissements et mouvements de caisse datés avant le jour choisi dans l’espace Archives, en lecture seule. Rien n’est supprimé, et on peut relancer la copie sans doublon."
>
	<Form action="?/copy">
		<Field label="Copier ce qui précède le" name="before" type="date" value="2026-01-01" required />
		<div><Button>Copier dans les archives</Button></div>
	</Form>
</Card>

<Card title="Déjà archivé">
	{#if data.summary.total}
		<p>
			{data.summary.total} enregistrements, du {formatDate(data.summary.from)} au
			{formatDate(data.summary.to)}.
		</p>
		<ul class="list-disc pl-5">
			{#each data.summary.byKind as row (row.kind)}<li>{row.label} : {row.count}</li>{/each}
		</ul>
		<p><a href="/archives">Consulter les archives</a></p>
	{:else}
		<p class="text-muted">Aucune archive pour le moment.</p>
	{/if}
</Card>
