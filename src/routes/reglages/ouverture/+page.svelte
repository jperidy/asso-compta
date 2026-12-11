<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const sides: [string, string][] = [
		['debit', 'Débit (ce que l’on possède)'],
		['credit', 'Crédit (ce que l’on doit)']
	];
</script>

<PageHeader title="Soldes d’ouverture" />

{#if data.posted}
	<Card
		title="Les soldes d’ouverture sont saisis"
		description="L’écriture d’ouverture est dans le journal des opérations diverses."
	>
		<Confirm
			action="?/cancel"
			label="Annuler les soldes d’ouverture"
			explanation="L’écriture est contre-passée ; vous pourrez la saisir à nouveau."
		/>
	</Card>
{:else}
	<Card
		title="D’où partent les comptes"
		description="À saisir une fois, au démarrage dans l’application, d’après le dernier bilan. Les soldes qui manquent pour équilibrer sont portés au report à nouveau."
	>
		<Form action="?/post">
			<Field label="Date d’ouverture" name="openingDate" type="date" value={data.start} required />
			<div class="grid gap-4 sm:grid-cols-2">
				{#each data.usual as account (account.code)}
					<Field
						label="{account.label} (compte {account.code}) (€)"
						name="amount_{account.code}"
						format="decimal"
					/>
				{/each}
			</div>
			<h3 class="font-medium">Autres comptes</h3>
			{#each { length: data.freeRows }, index (index)}
				<fieldset class="bg-surface grid gap-3 rounded-lg p-3 sm:grid-cols-3">
					<legend class="px-1 text-sm font-medium">Autre compte {index + 1}</legend>
					<Field label="Numéro de compte" name="code_{index}" />
					<Field label="Sens" name="side_{index}" options={sides} value="debit" />
					<Field label="Montant (€)" name="amount_free{index}" format="decimal" />
				</fieldset>
			{/each}
			<div><Button>Enregistrer les soldes d’ouverture</Button></div>
		</Form>
	</Card>
	<Card
		title="Ou importer la balance du cabinet"
		description="Un fichier CSV avec les colonnes Compte, Libellé, Débit, Crédit (une ligne par compte, par exemple tiré du bilan détaillé). Les comptes absents du plan sont créés avec leur libellé. Un écart d’arrondi se porte au compte 110 ou 119."
	>
		<Form action="?/import" upload>
			<Field label="Date d’ouverture" name="openingDate" type="date" value={data.start} required />
			<FileDrop label="Balance d’ouverture" name="files" accept=".csv" required />
			<div><Button variant="secondary">Importer la balance</Button></div>
		</Form>
	</Card>
{/if}
