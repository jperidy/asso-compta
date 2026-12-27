<script lang="ts">
	import EventFields from '#lib/components/actions/EventFields.svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { plural } from '#lib/domain/actions';
	import { addDays, isIsoDate } from '#lib/domain/dates';
	import { shortDay } from '#lib/domain/day-names';
	import { offsetText } from '#lib/domain/team-events';

	let { data } = $props();
	let startDate = $state('');
	let chosen = $derived(data.chosen);
	const model = $derived(data.models.find((one) => one.key === chosen));
	const dateOf = (one: { offset: number }) =>
		isIsoDate(startDate) ? addDays(startDate, one.offset) : '';
	const passed = $derived(
		model?.actions.some((one) => isIsoDate(startDate) && dateOf(one) < data.today) ?? false
	);
</script>

<PageHeader
	back={['/actions/evenements', 'Événements']}
	title="Nouvel événement"
	description="Un modèle ou une édition passée crée les actions d’un coup, avec leurs échéances calculées depuis la date."
/>

<Card>
	<Form>
		<EventFields school={data.school} values={data.values} people={data.people} bind:startDate />
		<Field
			label="Partir de"
			name="model"
			options={[
				['', 'Rien : j’ajouterai les actions'],
				...data.models.map((one): [string, string] => [one.key, one.label])
			]}
			bind:value={chosen}
		/>
		<!-- Without JavaScript, nothing tells which due dates have passed -->
		<noscript>
			<label>
				<input type="checkbox" name="catchUp" checked />
				Mettre à aujourd’hui les échéances déjà passées
			</label>
		</noscript>
		{#if model}
			{#if model.changeNote}
				<p class="rounded-xl border border-amber-300 bg-amber-50 p-3 whitespace-pre-line">
					<strong>À changer, noté la dernière fois :</strong>
					{model.changeNote}
				</p>
			{/if}
			<section aria-labelledby="preview" class="flex flex-col gap-2">
				<h2 id="preview" class="text-lg font-semibold">
					{plural(model.actions.length, 'action')} à prévoir
				</h2>
				<ul class="divide-line divide-y">
					{#each model.actions as one, index (index)}
						{@const date = dateOf(one)}
						<li class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
							<span>{one.title}</span>
							<span class="flex flex-wrap items-center gap-2">
								<span class="text-muted">
									{offsetText(one.offset)}{one.repeated
										? ', ou sa date si elle est déjà prévue'
										: ''}
								</span>
								{#if date}<strong>{shortDay(date)}</strong>{/if}
								{#if date && date < data.today}<Badge tone="bad" text="Déjà passée" />{/if}
							</span>
						</li>
					{/each}
				</ul>
				{#if passed && startDate >= data.today}
					<label class="flex items-start gap-2">
						<input type="checkbox" name="catchUp" checked class="mt-1 size-5" />
						<span>
							Mettre à aujourd’hui les échéances déjà passées
							<span class="text-muted block text-sm"> Sinon, ces actions naissent en retard. </span>
						</span>
					</label>
				{/if}
			</section>
		{/if}
		<FormEnd submit="Créer l’événement" back="/actions/evenements" />
	</Form>
</Card>
