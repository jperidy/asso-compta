<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();

	const hint = 'Séparés par des virgules. Un seul suffit à reconnaître le financeur.';
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Financeurs"
	description="Un financeur est reconnu par des mots du libellé bancaire, sans tenir compte des majuscules ni des accents. Le premier de la liste qui correspond l’emporte."
/>

{#each data.funders as funder (funder.id)}
	<Card title={funder.name}>
		<Form action="?/save">
			<input type="hidden" name="funder" value={funder.id} />
			<div class="grid gap-3 sm:grid-cols-2">
				<Field label="Nom" name="name" value={funder.name} required />
				<Field label="Mots du libellé" name="patterns" value={funder.patterns} {hint} required />
			</div>
			<div><Button variant="secondary">Enregistrer</Button></div>
		</Form>
		<Confirm
			label="Supprimer"
			context={funder.name}
			explanation="Les opérations restent en place, elles ne seront plus attribuées à ce financeur."
			action="?/delete"
		>
			<input type="hidden" name="funder" value={funder.id} />
		</Confirm>
	</Card>
{/each}

<Card title="Ajouter un financeur">
	{#key data.funders.length}
		<Form action="?/save">
			<div class="grid gap-3 sm:grid-cols-2">
				<Field label="Nom du nouveau financeur" name="name" required />
				<Field label="Mots à reconnaître" name="patterns" {hint} required />
			</div>
			<div><Button>Ajouter</Button></div>
		</Form>
	{/key}
</Card>

{#if data.unknown.length}
	<Card
		title="Subventions non identifiées ({data.unknown.length})"
		description="Repérez dans ces libellés un mot propre à chaque financeur."
	>
		<ul class="divide-line divide-y text-sm">
			{#each data.unknown.slice(0, 50) as subsidy, index (index)}
				<li class="flex flex-wrap justify-between gap-2 py-1.5">
					<span class="min-w-0 break-words">{formatDate(subsidy.date)} {subsidy.label}</span>
					<span class="whitespace-nowrap tabular-nums">{formatEuros(subsidy.amountCents)}</span>
				</li>
			{/each}
		</ul>
	</Card>
{/if}
