<script lang="ts">
	import { actions } from './ui/styles';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';
	import {
		categoryLabels,
		standingLabels,
		type MemberCategory,
		type StandingState
	} from '#lib/domain/members';
	import type { AudienceCriteria } from '#lib/domain/mail-audience';

	interface Props {
		name: string;
		criteria: AudienceCriteria;
		years: number[];
		groups: { id: number; name: string }[];
		cancel: string;
	}

	let { name, criteria, years, groups, cancel }: Props = $props();
	const stateList = Object.keys(standingLabels) as StandingState[];
	const categories = Object.keys(categoryLabels) as MemberCategory[];
	const answer = (value: { taken: boolean } | null) => (value ? (value.taken ? 'yes' : 'no') : '');
</script>

{#snippet checks(
	title: string,
	field: string,
	items: [string | number, string][],
	chosen: (string | number)[]
)}
	<fieldset class="flex flex-col gap-2">
		<legend class="font-medium">{title}</legend>
		<div class="flex flex-wrap gap-x-5 gap-y-2">
			{#each items as [value, label] (value)}
				<label class="flex items-center gap-2">
					<input
						type="checkbox"
						name={field}
						{value}
						checked={chosen.includes(value)}
						class="size-5"
					/>
					{label}
				</label>
			{/each}
		</div>
	</fieldset>
{/snippet}

{#snippet taken(title: string, field: string, value: { year: number; taken: boolean } | null)}
	<fieldset class="flex flex-wrap items-end gap-3">
		<legend class="font-medium">{title}</legend>
		<Field
			label="Année"
			name="{field}Year"
			type="number"
			value={value?.year ? String(value.year) : ''}
		/>
		<Field
			label="Réponse"
			name={field}
			options={[
				['', 'Peu importe'],
				['yes', 'En avait pris'],
				['no', 'N’en avait pas pris']
			]}
			value={answer(value)}
		/>
	</fieldset>
{/snippet}

<Form>
	<Field label="Nom de l’audience" name="name" value={name} required />
	<p class="text-muted text-sm">
		Chaque critère rempli doit être vrai ; au sein d’un critère, une seule valeur suffit. Les
		critères vides ne filtrent rien.
	</p>
	{@render checks(
		'Années de titres ou d’achats',
		'years',
		years.map((y) => [y, String(y)]),
		criteria.years
	)}
	{@render checks(
		'Catégories',
		'categories',
		categories.map((c) => [c, categoryLabels[c]]),
		criteria.categories
	)}
	{@render checks(
		'Cotisation aujourd’hui',
		'membership',
		stateList.map((s) => [s, standingLabels[s]]),
		criteria.membership
	)}
	{@render checks(
		'Licence aujourd’hui',
		'licence',
		stateList.map((s) => [s, standingLabels[s]]),
		criteria.licence
	)}
	{@render taken('Cotisation prise une année donnée', 'membershipTaken', criteria.membershipTaken)}
	{@render taken('Licence prise une année donnée', 'licenceTaken', criteria.licenceTaken)}
	{#if groups.length}
		{@render checks(
			'Groupes',
			'groups',
			groups.map((g) => [g.id, g.name]),
			criteria.groups
		)}
	{/if}
	<Field
		label="Utilisateurs de l’application"
		name="users"
		options={[
			['', 'Aucun'],
			['all', 'Tous les utilisateurs'],
			['admin', 'Les administrateurs']
		]}
		value={criteria.users}
	/>
	<Field
		label="A acheté un produit dont le nom contient"
		name="bought"
		value={criteria.bought}
		hint="Par exemple un stage ou un camp."
	/>
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href={cancel}>Annuler</Button>
	</div>
</Form>
