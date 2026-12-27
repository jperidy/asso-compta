<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { longDay } from '#lib/domain/day-names';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
	let started = $derived(data.started ? 'oui' : '');
</script>

<PageHeader
	{back}
	title={data.from ? 'Reporter ce travail' : 'Reporter l’échéance'}
	description={data.title}
/>

<Card>
	<Form>
		<input type="hidden" name="from" value={data.from} />
		<p>{data.from ? 'Travail placé le' : 'Échéance actuelle :'} {longDay(data.planned)}.</p>
		<Field
			label={data.from ? 'Nouveau jour' : 'Nouvelle échéance'}
			name="to"
			type="date"
			required
			min={data.least}
			value={data.to}
		/>
		<fieldset class="flex flex-col gap-2">
			<legend class="mb-1 text-sm font-medium">L’action a-t-elle déjà commencé ?</legend>
			<label class="flex min-h-11 items-center gap-2">
				<input type="radio" name="started" value="non" bind:group={started} required />
				Non, rien n’est fait
			</label>
			<label class="flex min-h-11 items-center gap-2">
				<input type="radio" name="started" value="oui" bind:group={started} />
				Oui : elle restera notée en retard
			</label>
		</fieldset>
		<!-- Without JavaScript the answer is not known yet: the field stays, and is ignored for a no -->
		{#if started !== 'non'}
			<Field
				label="Temps restant, si elle a commencé"
				name="remaining"
				required={started === 'oui'}
				placeholder="Estimé au total : {data.estimate}"
				hint="Par exemple 45 min, 1 h 30. C’est la place qu’elle prendra encore dans l’agenda."
			/>
		{/if}
		<FormEnd submit="Reporter" back={back[0]} />
	</Form>
</Card>
