<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { plural } from '#lib/domain/actions';
	import { fullDay } from '#lib/domain/day-names';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
</script>

<PageHeader {back} title="Annuler l’action" description={data.title} />

<Card>
	<Form>
		<Field label="Pourquoi ?" name="reason" required maxlength={300} />
		{#if data.next}
			<fieldset class="flex flex-col gap-2">
				<legend class="mb-1 text-sm font-medium">Cette action se répète</legend>
				<label class="flex min-h-11 items-center gap-2">
					<input type="radio" name="next" value="skip" checked />
					Sauter cette fois : la suivante est pour le {fullDay(data.next)}
				</label>
				<label class="flex min-h-11 items-center gap-2">
					<input type="radio" name="next" value="stop" /> Arrêter la répétition
				</label>
			</fieldset>
		{/if}
		{#if data.equipped}
			<p>La maintenance reste prévue dans le planning du matériel, sans personne pour la suivre.</p>
		{/if}
		{#if data.children}
			<p>
				{plural(
					data.children,
					'sous-action non finie sera annulée',
					'sous-actions non finies seront annulées'
				)} aussi.
			</p>
		{/if}
		{#if data.waiting.length}
			<p>
				Attendue par {data.waiting.map((title) => `« ${title} »`).join(', ')} : prévenez les responsables.
			</p>
		{/if}
		{#if data.required}
			<p>Cette action est indispensable : l’événement gardera la trace de son annulation.</p>
		{/if}
		<FormEnd submit="Annuler l’action" back={back[0]} danger />
	</Form>
</Card>
