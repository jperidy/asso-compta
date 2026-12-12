<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	title="Reprendre une année"
	description="Reprendre une année déjà reprise la remplace."
	back={['/budget/historique', 'Années passées']}
/>

<Card>
	<Form upload>
		<Field label="Année" name="year" type="number" value={data.lastYear} required />
		<FileDrop
			label="Fichier des comptes"
			name="files"
			accept=".txt,.csv,text/plain,text/csv"
			hint="Fichier des écritures comptables (FEC) de préférence, sinon un tableau Compte;Libellé;Montant."
			required
		/>
		<div class="flex flex-wrap gap-2">
			<Button>Reprendre cette année</Button>
			<Button href="/budget/historique" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Quel fichier ?">
	<ul class="list-disc pl-5">
		<li>
			<strong>FEC :</strong> demandez-le à votre expert-comptable. Ses dates permettent de prévoir ce
			qui reste à venir d’ici le 31 décembre.
		</li>
		<li>
			<strong>Totaux de l’année :</strong> trois colonnes « Compte;Libellé;Montant », une ligne par compte
			de charges (6) ou de produits (7), montants comme au compte de résultat. Ils servent aux comparaisons,
			pas à la prévision.
		</li>
	</ul>
</Card>
