<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();

	const download = (content: string) =>
		`data:text/csv;charset=utf-8,${encodeURIComponent(content)}`;
</script>

<PageHeader back={['/inventaire', 'Inventaire']} title="Importer un inventaire" />

<Card>
	<p>
		Deux fichiers CSV séparés par des points-virgules, depuis un tableur. Une référence déjà connue
		est ignorée : le même fichier peut être déposé plusieurs fois.
	</p>
	<ul class="list-disc pl-5">
		<li>
			<a href={download(data.templates.equipment)} download="materiel.csv">Modèle « matériel »</a> : une
			ligne par fiche. États : En service, Hors service, Sorti du parc. Les familles et parcs absents
			sont créés ; « Ensemble » donne le nom du regroupement (créé s’il n’existe pas dans ce parc), dont
			l’équipement suit le classement.
		</li>
		<li>
			<a href={download(data.templates.values)} download="valeurs.csv">Modèle « valeurs »</a> : une ligne
			par achat ; « Fiches » liste les références concernées, séparées par des virgules, et « Dépense
			» le numéro d’une dépense déjà enregistrée.
		</li>
	</ul>
	<Form upload>
		<FileDrop label="Fichier du matériel" name="equipment" accept=".csv,text/csv" />
		<FileDrop label="Fichier des valeurs" name="values" accept=".csv,text/csv" />
		<div><Button>Importer</Button></div>
	</Form>
</Card>
