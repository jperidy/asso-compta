<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { categoryLabels } from '#lib/domain/members';

	let { form } = $props();

	type Preview = Extract<NonNullable<typeof form>, { preview: unknown }>['preview'];
	let preview = $state.raw<Preview>();
	$effect(() => {
		if (form && 'preview' in form) preview = form.preview;
		else if (form && 'done' in form) preview = undefined;
	});
	const done = $derived(form && 'done' in form ? form.done : undefined);
</script>

<PageHeader back={['/adherents', 'Adhérents']} title="Importer depuis OuiRésa" />

{#if done}
	<Card title="Import terminé">
		<p role="status">{done}</p>
		<p><a href="/adherents">Voir les adhérents</a></p>
	</Card>
{/if}

<Card title="Récupérer les fichiers">
	<ol class="list-decimal pl-5">
		<li>Dans OuiRésa, <em>Clients, Liste des clients</em> : exporter en CSV (les clients).</li>
		<li>
			<em>Clients, Cotisations, Licences achetées</em> : exporter en CSV (les titres achetés).
		</li>
		<li>
			<em>Commandes, Exporter</em> : une année à la fois (les commandes servent aux clients non adhérents).
		</li>
	</ol>
</Card>

<Card
	title="Déposer les fichiers"
	description="Rien n’est enregistré à cette étape. Reprendre les mêmes fichiers ne crée pas de doublon, n’écrase pas ce que vous avez corrigé à la main et ne touche pas aux désinscriptions."
>
	<Form action="?/analyse" upload>
		<FileDrop label="Liste des clients" name="clients" accept=".csv" />
		<FileDrop label="Titres achetés (cotisations et licences)" name="titles" accept=".csv" />
		<FileDrop label="Commandes d’une année" name="orders" accept=".csv" />
		<div><Button variant={preview ? 'secondary' : 'primary'}>Analyser</Button></div>
	</Form>
</Card>

{#if preview}
	<Card title="Vérifier puis importer">
		<ul class="list-disc pl-5">
			<li>{preview.persons} personnes dont {preview.newPersons} nouvelles.</li>
			<li>{preview.titles} titres dont {preview.newTitles} nouveaux.</li>
			<li>{preview.orders} achats dont {preview.newOrders} nouveaux.</li>
			{#each preview.byCategory as row (`${row.year}${row.category}`)}
				<li>{row.year}, {categoryLabels[row.category]} : {row.people} personnes.</li>
			{/each}
		</ul>

		<Form action="?/confirm">
			<input type="hidden" name="clients" value={preview.contents.clients} />
			<input type="hidden" name="titles" value={preview.contents.titles} />
			<input type="hidden" name="orders" value={preview.contents.orders} />
			<input type="hidden" name="fileNames" value={preview.fileNames} />

			{#if preview.toClassify.length}
				<h3 class="text-lg font-semibold">À classer</h3>
				<p>
					Ces titres ne correspondent à aucune règle : dites ce qu’ils sont. Votre réponse est
					gardée pour les prochains imports.
				</p>
				{#each preview.toClassify as unknown, index (unknown.key)}
					<div class="grid gap-3 sm:grid-cols-2">
						<input type="hidden" name="classify" value={unknown.key} />
						<Field
							label="{unknown.type} · {unknown.title} ({unknown.count} lignes)"
							name="nature-{index}"
							options={[
								['MEMBERSHIP', 'Cotisation'],
								['LICENCE', 'Licence'],
								['OTHER', 'Autre : à ignorer pour les états']
							]}
							value="OTHER"
						/>
						<Field
							label="Si c’est une cotisation : catégorie"
							name="category-{index}"
							options={[
								['', 'Aucune'],
								['ANNUAL', 'Adhérent navigant à l’année'],
								['SEASONAL', 'Adhérent navigant saisonnier']
							]}
							value=""
						/>
					</div>
				{/each}
			{/if}

			{#if preview.toCheck.length}
				<h3 class="text-lg font-semibold">À vérifier ({preview.toCheckCount})</h3>
				<p>Rien n’est perdu : ces lignes sont importées, mais méritent un coup d’œil.</p>
				<ul class="list-disc pl-5">
					{#each preview.toCheck as item (item.where + item.reason)}<li>
							{item.where} : {item.reason}
						</li>{/each}
				</ul>
			{/if}
			{#if preview.excluded.length}
				<h3 class="text-lg font-semibold">Exclus ({preview.excludedCount})</h3>
				<ul class="list-disc pl-5">
					{#each preview.excluded as item (item.where)}<li>{item.where} : {item.reason}</li>{/each}
				</ul>
			{/if}
			<div class={actions}><Button>Importer</Button></div>
		</Form>
	</Card>
{/if}
