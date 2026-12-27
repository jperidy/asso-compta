<script lang="ts">
	import RulePreview from '#lib/components/RulePreview.svelte';
	import TargetFields from '#lib/components/TargetFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { usualAccounts } from '#lib/domain/bank';
	import { formatDate } from '#lib/domain/dates';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();

	const usual = Object.keys(usualAccounts);
	const initial = $derived.by(() => {
		const { query, editing } = data;
		if (query.pattern !== undefined) {
			return {
				pattern: query.pattern,
				target: query.target ?? '',
				code: query.code ?? '',
				budgetLine: query.budgetLine ?? '',
				minimum: query.minimum ?? ''
			};
		}
		const code = editing?.accountCode ?? '';
		return {
			pattern: editing?.pattern ?? '',
			target: editing?.categoryId
				? `category:${editing.categoryId}`
				: !code
					? ''
					: usual.includes(code)
						? `account:${code}`
						: 'other:',
			code: usual.includes(code) ? '' : code,
			budgetLine: String(editing?.budgetLineId ?? ''),
			minimum: editing?.minCents ? toDecimalString(editing.minCents) : ''
		};
	});
	const ruleId = $derived(data.editing?.id ?? '');
	const changing = $derived(data.preview?.impacted.filter((l) => l.changes).length ?? 0);
</script>

<PageHeader
	back={['/banque/regles', 'Règles de classement']}
	title={data.editing ? `Modifier la règle ${data.editing.pattern}` : 'Nouvelle règle'}
	description="Vous voyez les opérations concernées avant d’enregistrer."
/>

<div id="regle">
	<Card>
		{#key JSON.stringify(initial)}
			<form method="GET" action="/banque/regles/edition#apercu" class="flex flex-col gap-4">
				<input type="hidden" name="regle" value={ruleId} />
				<input type="hidden" name="apercu" value="1" />
				<div class="grid gap-3 sm:grid-cols-3">
					<Field
						label="Texte contenu dans le libellé"
						name="pattern"
						value={initial.pattern}
						hint="Sans tenir compte des majuscules ni des accents. * remplace n’importe quel texte : REM DE * CHEQUE."
						required
					/>
					<TargetFields categories={data.categories} chart={data.chart} {initial} />

					<Field
						label="Montant minimum (€)"
						name="minimum"
						value={initial.minimum}
						format="decimal"
						hint="Facultatif : la règle ne vaut qu’à partir de ce montant."
					/>
				</div>
				<details open={Boolean(initial.budgetLine)}>
					<summary class="cursor-pointer font-medium">
						Imposer un poste de budget (sinon, il vient de la catégorie)
					</summary>
					<div class="mt-2 grid gap-3 sm:grid-cols-3">
						<Field
							label="Poste de budget"
							name="budgetLine"
							value={initial.budgetLine}
							options={[
								['', 'Automatique, d’après la catégorie'],
								...data.lines.map((l): [number, string] => [l.id, l.name])
							]}
						/>
					</div>
				</details>
				<div class="flex flex-wrap items-center gap-3">
					<Button>Voir les opérations concernées</Button>
				</div>
			</form>
		{/key}
		{#if data.editing}
			{#key data.editing.id}
				<Confirm
					action="?/remove"
					label="Supprimer la règle"
					explanation="Les opérations déjà rangées gardent leur classement."
				>
					<input type="hidden" name="rule" value={data.editing.id} />
				</Confirm>
			{/key}
		{/if}
		{#if data.previewError}<p role="alert" class="font-medium text-red-800">
				{data.previewError}
			</p>{/if}
	</Card>
</div>

{#if data.preview}
	{@const { impacted, shadowed, orphaned, byHand, unchanged, currentYear } = data.preview}
	<div id="apercu">
		<Card
			title="Opérations concernées"
			description="{impacted.length} à voir, dont {changing} modifiable(s). {unchanged} déjà conforme(s). Sont cochées celles de {currentYear}, hors choix probablement faits à la main."
		>
			<Form action="?/apply">
				{#each ['regle', 'pattern', 'target', 'code', 'budgetLine', 'minimum'] as name (name)}
					<input type="hidden" {name} value={data.query[name] ?? ''} />
				{/each}
				{#if impacted.length > 10}
					<div><Button>Enregistrer la règle et modifier les opérations cochées</Button></div>
				{/if}
				{#key JSON.stringify(data.query)}
					<RulePreview lines={impacted} {currentYear} />
				{/key}
				<div><Button>Enregistrer la règle et modifier les opérations cochées</Button></div>
			</Form>
			{#each [{ title: 'Une autre règle plus précise l’emporte', list: shadowed }, { title: 'Ne correspondent plus : leur classement est conservé', list: orphaned }, { title: 'Un mouvement de caisse saisi à la main est sans doute le même : à rapprocher, non classées', list: byHand }] as group (group.title)}
				{#if group.list.length}
					<details>
						<summary class="cursor-pointer font-medium">
							{group.title} ({group.list.length})
						</summary>
						<ul class="mt-2 text-sm">
							{#each group.list as line (line.id)}
								<li>
									{formatDate(line.date)} - {line.label}
									{#if 'by' in line}(règle « {line.by} »){/if}
								</li>
							{/each}
						</ul>
					</details>
				{/if}
			{/each}
		</Card>
	</div>
{/if}
