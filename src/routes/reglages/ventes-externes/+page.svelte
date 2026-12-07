<script lang="ts">
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { receiptMethods } from '#lib/domain/labels';

	let { data, form } = $props();

	type Preview = Extract<NonNullable<typeof form>, { preview: unknown }>['preview'];
	let preview = $state.raw<Preview>();

	$effect(() => {
		if (form && 'preview' in form) preview = form.preview;
		else if (form && 'done' in form) preview = undefined;
	});

	const options = $derived<[string | number, string][]>([
		['', 'Choisir un compte'],
		...data.accounts.map((a): [string, string] => [a.code, `${a.code} ${a.label}`])
	]);
</script>

<PageHeader title="Ventes d’un outil externe" />
<SettingsNav />

<Card
	title="1. Choisir les fichiers"
	description="Reprend les ventes saisies dans un outil de billetterie ou de réservation. Chaque commande devient une facture, ses paiements restent à rapprocher de la banque. Reprendre deux fois les mêmes fichiers ne crée pas de doublon."
>
	<Form action="?/analyse" upload>
		<Field
			label="Outil de vente"
			name="connector"
			options={data.connectors.map((c): [string, string] => [c.id, c.label])}
			value="ouiresa"
			required
		/>
		<Field
			label="Nom de l’outil (format standard seulement)"
			name="system"
			hint="Les ventes sont retrouvées sous ce nom ; il n’est pas utilisé avec un outil de la liste."
		/>
		{#each data.connectors as connector (connector.id)}
			<fieldset class="flex flex-col gap-3">
				<legend class="font-medium">Fichiers : {connector.label}</legend>
				{#each connector.files as file (file.key)}
					<FileDrop
						label={file.label}
						name="{connector.id}-{file.key}"
						accept=".csv"
						hint={file.hint}
					/>
				{/each}
			</fieldset>
		{/each}
		<div><Button variant="secondary">Analyser</Button></div>
	</Form>
</Card>

{#if form && 'done' in form}
	<p role="status">{form.done}</p>
{/if}

{#if preview}
	<Card title="2. Vérifier puis importer">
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
		<Form action="?/confirm">
			<input type="hidden" name="system" value={preview.system} />
			<input type="hidden" name="salesContent" value={preview.salesContent} />
			<input type="hidden" name="paymentsContent" value={preview.paymentsContent} />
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
