<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import ExampleFiles from '#lib/components/ui/ExampleFiles.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { expenseExample, starterExample } from '#lib/domain/examples';

	let { data, form } = $props();

	type Preview = Extract<NonNullable<typeof form>, { preview: unknown }>['preview'];
	let preview = $state.raw<Preview>();

	$effect(() => {
		if (form && 'preview' in form) preview = form.preview;
		else if (form && 'done' in form) preview = undefined;
	});

	const options = $derived<[string | number, string][]>([
		['', 'Choisir une catégorie'],
		...data.categories.map((c): [number, string] => [c.id, c.label])
	]);
</script>

<PageHeader title="Reprise des fichiers de l’ancien outil" />

<Card
	title="Historique bancaire, budget et investissements"
	description="Fichiers CSV de reprise : postes, historique, règles, budget et plan d’investissement. Importez d’abord un relevé OFX dans « Banque ». Tous les fichiers peuvent être déposés ensemble ; les reprendre deux fois ne crée pas de doublon."
>
	<Form action="?/starter" upload class="flex flex-col items-start gap-3">
		<div class="w-full">
			<FileDrop label="Fichiers de reprise" name="starter" accept=".csv" multiple required />
		</div>
		<Button>Reprendre ces fichiers</Button>
	</Form>
	<ExampleFiles files={starterExample} />
	{#if form && 'results' in form}
		<ul class="list-disc pl-5">
			{#each form.results as result (result)}<li>{result}</li>{/each}
		</ul>
	{/if}
</Card>

<h2>Dépenses</h2>

<Card title="1. Choisir les fichiers">
	<p>
		Reprend des dépenses depuis un export CSV aux colonnes Numéro, Date, Montant, Tiers, Catégories,
		Sous-catégorie, Mode paiement, Ref. Paiement (date de paiement) et Commentaire.
	</p>
	<Form action="?/analyse" upload>
		<FileDrop label="Export des dépenses (CSV)" name="files" accept=".csv" required />
		<FileDrop
			label="Rapprochement bancaire (CSV, facultatif)"
			name="bank"
			accept=".csv"
			hint="Colonnes Ligne, Date de paiement proposée et Résultat."
		/>
		<div><Button variant="secondary">Analyser</Button></div>
	</Form>
	<ExampleFiles files={expenseExample} />
</Card>

{#if preview}
	<Card title="2. Vérifier puis importer">
		<p>
			{preview.count} dépenses, pour <Money cents={preview.totalCents} />, dont {preview.unpaid} sans
			paiement enregistré.
		</p>
		{#if preview.rejected.length}
			<p class="font-medium">Lignes qui ne seront pas reprises :</p>
			<ul class="list-disc pl-5">
				{#each preview.rejected as reason (reason)}<li>{reason}</li>{/each}
			</ul>
		{/if}
		<Form action="?/confirm">
			<input type="hidden" name="content" value={preview.content} />
			<input type="hidden" name="reconciliation" value={preview.reconciliation} />
			<p>Indiquez la catégorie à utiliser pour chaque ancienne catégorie.</p>
			<div class="grid gap-4 sm:grid-cols-2">
				{#each preview.groups as group, index (group.name)}
					<input type="hidden" name="group" value={group.name} />
					<Field
						label="{group.name} ({group.count})"
						name="category-{index}"
						{options}
						value={data.categories.find((c) => c.label === group.name.split(' / ').at(-1))?.id ??
							''}
						required
					/>
				{/each}
			</div>
			<fieldset class="flex flex-col gap-1">
				<legend class="font-medium">
					Cochez les personnes à rembourser (notes de frais), et non des fournisseurs
				</legend>
				<div class="grid gap-1 sm:grid-cols-3">
					{#each preview.suppliers as name (name)}
						<label class="flex gap-2">
							<input type="checkbox" name="reimbursed" value={name} />
							{name}
						</label>
					{/each}
				</div>
			</fieldset>
			<div><Button>Importer les dépenses</Button></div>
		</Form>
	</Card>
{/if}
