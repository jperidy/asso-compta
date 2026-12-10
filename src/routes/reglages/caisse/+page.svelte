<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Caisse : repérer les espèces" />

<Card
	title="Mots qui signalent un dépôt ou un retrait d’espèces"
	description="Une opération du relevé dont le libellé contient l’un de ces mots entiers est proposée comme mouvement de caisse (Caisse, et « Mouvement entre la caisse et la banque »). Rien n’est enregistré sans votre validation. Un mot par ligne ou séparés par des virgules ; les majuscules et les accents n’ont pas d’importance ; plusieurs mots (« REMISE ESP ») se cherchent dans cet ordre."
>
	<Form action="?/save">
		{#key data.words}
			<Field
				label="Mots à repérer"
				name="words"
				multiline
				value={data.words}
				hint="Ex. VERST, DEPOT, RETRAIT, AUTOMATE"
			/>
		{/key}
		<div class="flex flex-wrap gap-2">
			<Button>Enregistrer</Button>
		</div>
	</Form>
	<Form action="?/reset">
		<Button variant="secondary">Rétablir la liste d’origine</Button>
	</Form>
</Card>

<Card
	title="Délai avant alerte"
	description="Une entrée ou une sortie d’espèces sans explication passe en alerte au bout de ce nombre de jours."
>
	<Form action="?/alert">
		{#key data.days}
			<Field label="Nombre de jours" name="days" type="number" value={data.days} required />
		{/key}
		<div><Button>Enregistrer le délai</Button></div>
	</Form>
</Card>
