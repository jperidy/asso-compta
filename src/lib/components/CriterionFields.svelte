<script lang="ts">
	import { untrack } from 'svelte';
	import { field as fieldClass, fullControl } from './ui/styles';
	import Field from './ui/Field.svelte';
	import {
		answerLabels,
		readableType,
		stateLabels,
		traitLabels,
		typeKey,
		userLabels,
		yearOptions,
		type Criterion
	} from '#lib/domain/mail-audience';
	import type { AudienceChoices } from '#lib/server/services/mail-audience';

	interface Props {
		/** Ends the name of every field of this criterion */
		key: number;
		criterion: Criterion;
		choices: AudienceChoices;
		stateTitle?: string;
	}

	let { key, criterion, choices, stateTitle = 'État le jour de l’envoi' }: Props = $props();
	const uid = $props.id();
	// Once shown, the fields keep what is being typed: an answer of the server must not overwrite it
	const c = untrack(() => criterion);

	/** The types found in the data, and those of the rule that are no longer there */
	const typeOptions = (
		known: string[],
		chosen: string[],
		label = (t: string) => t
	): [string, string][] => {
		const keys = new Set(known.map(typeKey));
		return [...known, ...chosen.filter((t) => !keys.has(typeKey(t)))].map((t) => [t, label(t)]);
	};
	const years = (chosen: string[], current: number) => {
		const fixed = chosen.filter((y) => /^\d+$/.test(y)).map(Number);
		return yearOptions(
			[...new Set([...choices.years, ...fixed])].sort((a, b) => b - a),
			current
		);
	};
	const includesType = (chosen: string[], type: string) =>
		chosen.some((c) => typeKey(c) === typeKey(type));
</script>

{#snippet checks(
	title: string,
	name: string,
	items: [string | number, string][],
	isChosen: (value: string | number) => boolean,
	none = ''
)}
	<fieldset class="flex flex-col gap-2">
		<legend class="mb-1 text-sm font-medium">
			{title}{#if none}<span class="text-muted font-normal">&nbsp;({none})</span>{/if}
		</legend>
		<div class="flex flex-wrap gap-x-5 gap-y-2">
			{#each items as [value, label] (value)}
				<label class="flex items-center gap-2">
					<input type="checkbox" {name} {value} checked={isChosen(value)} class="size-5" />
					{label}
				</label>
			{/each}
		</div>
	</fieldset>
{/snippet}

<div class="grid gap-3 sm:grid-cols-2">
	<div class={fieldClass}>
		<label for="{uid}-has-{key}" class="text-sm font-medium">Condition</label>
		<select id="{uid}-has-{key}" name="has_{key}" class={fullControl}>
			<option value="yes" selected={c.has}>{answerLabels[c.kind][0]}</option>
			<option value="no" selected={!c.has}>{answerLabels[c.kind][1]}</option>
		</select>
	</div>
	{#if c.kind === 'user'}
		<Field label="Compte" name="users_{key}" options={Object.entries(userLabels)} value={c.users} />
	{:else if c.kind === 'purchase'}
		<Field
			label="Nom du produit contenant"
			name="product_{key}"
			value={c.product}
			placeholder="Facultatif"
		/>
	{/if}
</div>
{#if c.kind === 'membership' || c.kind === 'licence'}
	{@const known = c.kind === 'membership' ? choices.membershipTypes : choices.licenceTypes}
	{@const types = typeOptions(known, c.types)}
	{#if types.length}
		{@render checks(
			'Type',
			`types_${key}`,
			types,
			(v) => includesType(c.types, String(v)),
			'tous si rien n’est coché'
		)}
	{/if}
	{@render checks(
		'Année',
		`years_${key}`,
		years(c.years, choices.current[c.kind]),
		(v) => c.years.includes(String(v)),
		'peu importe si rien n’est coché'
	)}
	{@render checks(
		stateTitle,
		`states_${key}`,
		Object.entries(stateLabels),
		(v) => c.states.some((s) => s === v),
		'peu importe si rien n’est coché'
	)}
{:else if c.kind === 'purchase'}
	{@const types = typeOptions(choices.productTypes, c.types, readableType)}
	{#if types.length}
		{@render checks(
			'Type de produit',
			`types_${key}`,
			types,
			(v) => includesType(c.types, String(v)),
			'tous si rien n’est coché'
		)}
	{/if}
	{@render checks(
		'Année',
		`years_${key}`,
		years(c.years, choices.current.purchase),
		(v) => c.years.includes(String(v)),
		'peu importe si rien n’est coché'
	)}
{:else if c.kind === 'person'}
	{@render checks('Valeurs', `traits_${key}`, Object.entries(traitLabels), (v) =>
		c.traits.some((t) => t === v)
	)}
{:else if c.kind === 'group'}
	{#if choices.groups.length}
		{@render checks(
			'Listes de diffusion',
			`groups_${key}`,
			choices.groups.map((g) => [g.id, g.name]),
			(v) => c.groups.includes(Number(v))
		)}
	{:else}
		<p class="text-muted text-sm">
			Aucune liste pour l’instant : créez-en une dans « Communication », onglet « Listes de
			diffusion ».
		</p>
	{/if}
{/if}
