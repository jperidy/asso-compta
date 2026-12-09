<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import ExampleFiles from '#lib/components/ui/ExampleFiles.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { salesExample } from '#lib/domain/examples';
	import { receiptMethods } from '#lib/domain/labels';

	let { data, form } = $props();

	type Preview = Extract<NonNullable<typeof form>, { preview: unknown }>['preview'];
	let preview = $state.raw<Preview>();

	$effect(() => {
		if (form && 'preview' in form) preview = form.preview;
		else if (form && 'done' in form) preview = undefined;
	});

	const tool = $derived(data.selected);
	const done = $derived(form && 'done' in form ? form.done : undefined);
	const step = $derived(done ? 4 : preview ? 3 : tool ? 2 : 1);
	const stepNames = ['Choisir l’outil', 'Déposer les fichiers', 'Vérifier', 'Terminé'];

	const options = $derived<[string | number, string][]>([
		['', 'Choisir un compte'],
		...data.accounts.map((a): [string, string] => [a.code, `${a.code} ${a.label}`])
	]);
</script>

<PageHeader
	title={tool ? `Importer les ventes : ${tool.label}` : 'Importer des ventes'}
	back={tool ? ['/ventes/import', 'Changer d’outil'] : ['/ventes?type=factures', 'Factures']}
/>

<ol class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
	{#each stepNames as name, index (name)}
		<li
			aria-current={step === index + 1 ? 'step' : undefined}
			class="text-muted aria-[current=step]:text-primary-dark aria-[current=step]:font-semibold"
		>
			{index + 1}. {name}
		</li>
	{/each}
</ol>

{#if !tool}
	<p>
		Reprenez ici les ventes saisies dans un outil de billetterie ou de réservation. Les factures
		faites dans cette application n’ont pas besoin d’être importées.
	</p>
	<h2>D’où viennent vos ventes ?</h2>
	<ul class="grid items-start gap-4 sm:grid-cols-2">
		{#each data.connectors as connector (connector.id)}
			<li>
				<Card>
					<h3 class="text-lg font-semibold">{connector.label}</h3>
					<p>
						<Badge
							tone={connector.kind === 'tool' ? 'good' : 'neutral'}
							text={connector.kind === 'tool' ? 'Extension dédiée' : 'Format ouvert'}
						/>
					</p>
					<p>{connector.description}</p>
					<div>
						<Button
							href="/ventes/import?outil={connector.id}"
							variant={connector.kind === 'tool' ? 'primary' : 'secondary'}
						>
							Importer : {connector.label}
						</Button>
					</div>
				</Card>
			</li>
		{/each}
	</ul>
	{#if data.imports.length}
		<Card title="Derniers imports">
			<ul class="list-disc pl-5">
				{#each data.imports as batch (batch.id)}
					<li>
						{formatDate(batch.date)}, {batch.system} : {batch.documentCount} ventes et {batch.paymentCount}
						paiements ajoutés.
					</li>
				{/each}
			</ul>
		</Card>
	{/if}
{:else}
	{#if done}
		<Card title="Import terminé">
			<p role="status">{done}</p>
			<p>Et maintenant :</p>
			<ul class="list-disc pl-5">
				<li><a href="/ventes?type=factures">Voir les factures reprises</a></li>
				<li><a href="/banque/encaissements">Rapprocher les paiements de la banque</a></li>
				<li><a href="/ventes/chiffre-affaires">Consulter le chiffre d’affaires</a></li>
			</ul>
		</Card>
	{/if}

	<Card title="Récupérer les fichiers">
		<ol class="list-decimal pl-5">
			{#each tool.steps as instruction (instruction)}<li>{instruction}</li>{/each}
		</ol>
	</Card>

	<Card
		title="Déposer les fichiers"
		description="Rien n’est enregistré à cette étape. Reprendre deux fois les mêmes fichiers ne crée pas de doublon."
	>
		<Form action="?/analyse&outil={tool.id}" upload>
			<input type="hidden" name="connector" value={tool.id} />
			{#if !tool.system}
				<Field
					label="Nom de l’outil de vente"
					name="system"
					placeholder="Ex. OuiRésa"
					hint="Les ventes sont retrouvées sous ce nom : gardez le même d’un import à l’autre."
					required
				/>
			{/if}
			{#each tool.files as file (file.key)}
				<FileDrop label={file.label} name="{tool.id}-{file.key}" accept=".csv" hint={file.hint} />
			{/each}
			<div><Button variant={preview ? 'secondary' : 'primary'}>Analyser</Button></div>
		</Form>
		<ExampleFiles files={salesExample[tool.id] ?? salesExample.standard!} />
	</Card>
{/if}

{#if tool && preview}
	<Card title="Vérifier puis importer">
		<p>
			{preview.salesCount} commandes pour <Money cents={preview.salesCents} />, {preview.paymentsCount}
			paiements pour <Money cents={preview.paymentsCents} />.
		</p>
		<ul class="list-disc pl-5">
			{#if preview.alreadyImported}
				<li>
					{preview.alreadyImported} commandes sont déjà dans l’application : elles seront ignorées.
				</li>
			{/if}
			<li>
				{preview.invoiceCount} factures et avoirs pour <Money cents={preview.invoicedCents} />.
			</li>
			<li>{preview.unpaid} commandes ne sont pas soldées par les paiements du fichier.</li>
			{#if preview.creditsCents}
				<li>
					Des avoirs de <Money cents={preview.creditsCents} /> viendront en diminution du chiffre d’affaires.
				</li>
			{/if}
			{#if preview.overpaid.length}
				<li>
					Paiements supérieurs au total de la commande : {preview.overpaid.join(', ')}.
				</li>
			{/if}
			{#if preview.orphans}
				<li>{preview.orphans} paiements ne correspondent à aucune commande du fichier.</li>
			{/if}
			{#each preview.methods as item (item.method)}
				<li>{receiptMethods[item.method]} : <Money cents={item.totalCents} /></li>
			{/each}
		</ul>
		{#if preview.warnings.length}
			<p class="font-medium">À vérifier avant d’importer :</p>
			<ul class="list-disc pl-5">
				{#each preview.warnings as warning (warning)}<li>{warning}</li>{/each}
			</ul>
		{/if}
		{#if preview.rejectedCount}
			<p class="font-medium">{preview.rejectedCount} lignes ne seront pas reprises :</p>
			<ul class="list-disc pl-5">
				{#each preview.rejected as reason (reason)}<li>{reason}</li>{/each}
			</ul>
		{/if}
		<Form action="?/confirm&outil={tool?.id}">
			<input type="hidden" name="system" value={preview.system} />
			<input type="hidden" name="salesContent" value={preview.salesContent} />
			<input type="hidden" name="paymentsContent" value={preview.paymentsContent} />
			<input type="hidden" name="invoicesContent" value={preview.invoicesContent} />
			<input type="hidden" name="fileNames" value={preview.fileNames} />
			<p>Indiquez le compte de l’application à utiliser pour chaque code comptable du fichier.</p>
			<div class="grid gap-4 sm:grid-cols-2">
				{#each preview.accounts as use, index (use.code)}
					<input type="hidden" name="code" value={use.code} />
					<Field
						label="{use.code || 'Sans code'} ({use.lines} lignes)"
						name="account-{index}"
						{options}
						value={use.suggestion}
						required
					/>
				{/each}
			</div>
			<div><Button>Importer les ventes</Button></div>
		</Form>
	</Card>
{/if}
