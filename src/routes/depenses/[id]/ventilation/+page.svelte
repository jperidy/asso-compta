<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import AttachmentPreview from '#lib/components/AttachmentPreview.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const back = $derived(carry(`/depenses/${purchase.id}`));
	const categories = $derived(data.categories.map((c): [number, string] => [c.id, c.label]));
	const files = $derived(purchase.attachments ?? []);
	const rows = $derived(
		Array.from({ length: data.rows }, (_, index) => purchase.lines[index] ?? null)
	);
</script>

<PageHeader
	back={[back, `Dépense ${purchase.number}`]}
	title="Découper la dépense {purchase.number}"
/>

{#if files.length}
	<details class="border-line bg-surface rounded-xl border p-4 lg:hidden">
		<summary class="cursor-pointer font-semibold">Voir la facture</summary>
		<div class="mt-3"><AttachmentPreview attachments={files} /></div>
	</details>
{/if}

<div class={files.length ? 'grid items-start gap-4 lg:grid-cols-2' : ''}>
	<Card
		title="Une facture, plusieurs catégories"
		description="Découpez le total de {toDecimalString(
			purchase.amountCents
		)} € en lignes : chacune a sa catégorie, et son axe si vous en utilisez un. La somme des lignes doit être égale au total. Une période concernée, facultative, sert à rattacher la charge à son exercice."
	>
		<Form>
			{#each rows as line, index (index)}
				<fieldset class="bg-surface flex flex-col gap-3 rounded-lg p-4">
					<legend class="px-1 font-semibold">Ligne {index + 1}</legend>
					<div class="grid gap-3 sm:grid-cols-2">
						<Field label="Libellé" name="label_{index}" value={line?.label ?? ''} />
						<Field
							label="Montant (€)"
							name="amount_{index}"
							format="signed"
							value={line ? toDecimalString(line.amountCents) : ''}
						/>
						<Field
							label="Catégorie"
							name="categoryId_{index}"
							options={[['', 'Choisir une catégorie'], ...categories]}
							value={line?.categoryId ?? ''}
						/>
						{#if data.axis}
							<Field
								label={data.axis.label}
								name="axisValueId_{index}"
								options={[
									['', 'Aucune'],
									...data.axis.values.map((v): [number, string] => [v.id, v.name])
								]}
								value={line?.axisValueId ?? ''}
							/>
						{/if}
						<Field
							label="Période concernée : début"
							name="serviceStart_{index}"
							type="date"
							value={line?.serviceStart ?? ''}
						/>
						<Field
							label="Période concernée : fin"
							name="serviceEnd_{index}"
							type="date"
							value={line?.serviceEnd ?? ''}
						/>
					</div>
				</fieldset>
			{/each}
			<p>Total de la dépense : <Money cents={purchase.amountCents} /></p>
			<div class={actions}>
				<Button>Enregistrer la répartition</Button>
				<Button
					href={carry(`/depenses/${purchase.id}/ventilation?lignes=${data.rows + 1}`)}
					variant="secondary"
				>
					Ajouter une ligne
				</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
	{#if files.length}
		<aside
			aria-label="Facture"
			class="border-line bg-surface sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border p-4 max-lg:hidden"
		>
			<AttachmentPreview attachments={files} />
		</aside>
	{/if}
</div>
