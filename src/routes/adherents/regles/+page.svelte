<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { describeRule, natureLabels } from '#lib/domain/members';

	let { data } = $props();
	const months: [number, string][] = [
		'janvier',
		'février',
		'mars',
		'avril',
		'mai',
		'juin',
		'juillet',
		'août',
		'septembre',
		'octobre',
		'novembre',
		'décembre'
	].map((m, i) => [i + 1, m]);
	const year = new Date().getFullYear();
</script>

<PageHeader back={['/adherents', 'Adhérents']} title="Règles de validité" />
<Form>
	{#each [['m', 'Cotisation', data.rules.membership], ['l', 'Licence', data.rules.licence]] as const as [prefix, title, rule] (prefix)}
		<Card {title} description={describeRule(year, rule)}>
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Field
					label="Début : jour"
					name="{prefix}StartDay"
					type="number"
					min="1"
					max="31"
					value={rule.startDay}
					required
				/>
				<Field
					label="Début : mois"
					name="{prefix}StartMonth"
					options={months}
					value={rule.startMonth}
				/>
				<Field
					label="Fin : jour"
					name="{prefix}EndDay"
					type="number"
					min="1"
					max="31"
					value={rule.endDay}
					required
				/>
				<Field label="Fin : mois" name="{prefix}EndMonth" options={months} value={rule.endMonth} />
			</div>
			<label class="flex items-center gap-2">
				<input type="checkbox" name="{prefix}EndNextYear" checked={rule.endNextYear} />
				La période finit l’année suivante (saison de septembre à août, par exemple)
			</label>
			<Field
				label="Jours de délai après la fin"
				name="{prefix}GraceDays"
				type="number"
				min="0"
				max="366"
				value={rule.graceDays}
				hint="0 : aucun délai. Un titre reste « à jour » ces jours-là."
				required
			/>
		</Card>
	{/each}
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href="/adherents">Annuler</Button>
	</div>
</Form>

<Card
	title="Classement des titres"
	description="Comment le type et le titre lus à l’import deviennent une nature et une catégorie (modifiable à l’import des titres inconnus)."
>
	{#if data.titleRules.length}
		<ul class="list-disc pl-5">
			{#each data.titleRules as rule, index (index)}
				<li>
					Type contenant « {rule.typePattern} »{#if rule.titlePattern}, titre contenant « {rule.titlePattern}
						»{/if} :
					{natureLabels[rule.nature]}{#if rule.category}, {rule.category === 'ANNUAL'
							? 'à l’année'
							: 'saisonnier'}{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune règle enregistrée : le premier import prendra celles d’OuiRésa.</p>
	{/if}
</Card>
