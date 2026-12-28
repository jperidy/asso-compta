<script lang="ts">
	import { onMount } from 'svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { longDay, shortDay } from '#lib/domain/day-names';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
	let started = $derived(data.started ? 'oui' : '');
	let to = $derived(data.to);
	/** Without JavaScript the answers are not known: nothing is required or hidden because of them */
	let live = $state(false);
	onMount(() => {
		live = true;
	});
	const beyond = $derived(data.dueDate !== '' && to > data.dueDate);
</script>

<PageHeader
	{back}
	title={data.from ? 'Déplacer ce travail' : 'Reporter l’échéance'}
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
			bind:value={to}
		/>
		{#if data.asks}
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
		{:else}
			<input type="hidden" name="started" value="oui" />
			<p>Elle avait déjà commencé : elle reste notée en retard.</p>
		{/if}
		<!-- Without JavaScript the answer is not known yet: the field stays, and is ignored for a no -->
		{#if started !== 'non'}
			<Field
				label={data.asks ? 'Temps restant, si elle a commencé' : 'Temps restant'}
				name="remaining"
				required={live && started === 'oui'}
				placeholder="Estimé au total : {data.estimate}"
				hint="Par exemple 45 min, 1 h 30. C’est la place qu’elle prendra encore dans l’agenda."
			/>
		{/if}
		{#if data.asks && data.dueDate && (!live || (beyond && started !== 'oui'))}
			<label class="flex min-h-11 items-center gap-2">
				<input type="checkbox" name="moveDue" checked />
				Reporter aussi l’échéance si ce jour est après : elle est le {longDay(data.dueDate)}
			</label>
		{/if}
		{#if data.waiting.length}
			<p>
				Attendue par {data.waiting
					.map(({ title, dueDate }) => `« ${title} » (${shortDay(dueDate)})`)
					.join(', ')} : vérifiez leurs dates.
			</p>
		{/if}
		<FormEnd submit={data.from ? 'Déplacer' : 'Reporter'} back={back[0]} />
	</Form>
</Card>
