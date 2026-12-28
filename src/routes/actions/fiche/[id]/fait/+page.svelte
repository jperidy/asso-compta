<script lang="ts">
	import { shortList } from '#lib/domain/inventory';
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { plural } from '#lib/domain/actions';
	import { fullDay } from '#lib/domain/day-names';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.action.id}`, data.action.title]));
	const readers = $derived(
		data.action.relay
			? 'du responsable, de la personne qui note l’avancement et de la direction'
			: 'du responsable et de la direction'
	);
</script>

<PageHeader {back} title="C’est fait" description={data.action.title} />

{#if data.remaining.length}
	<Card
		title="Il reste {plural(data.remaining.length, 'sous-action')} à finir avant"
		description="Terminez-les ou annulez-les, puis revenez ici."
	>
		<ActionList actions={data.remaining} />
	</Card>
{:else}
	<Card>
		<Form>
			<div class="grid gap-4 sm:grid-cols-2">
				<Field
					label="Date de réalisation"
					name="doneDate"
					type="date"
					required
					max={data.today}
					value={data.today}
				/>
				<Field
					label="Temps passé, optionnel"
					name="spent"
					placeholder="Estimé : {data.estimate}"
					hint="Vous pouvez laisser vide. Visible seulement {readers}. Ne remplit pas « Mes heures »."
				/>
			</div>
			<Field label="Observations" name="comment" multiline />
			{#if data.action.blockers.length}
				<p>
					Elle attendait encore {data.action.blockers.map((one) => `« ${one.title} »`).join(', ')} : vérifiez
					que ce n’est pas un oubli.
				</p>
			{/if}
			{#if data.action.equipmentLeft.length}
				<p>
					C’est aussi noté au journal de {shortList(data.action.equipmentLeft)}. Le coût et la
					facture se notent ensuite dans le matériel.
				</p>
				{#if data.mayNoteEach}
					<p>
						Une partie seulement est faite ? Notez chaque matériel dans <a
							href="/inventaire/maintenances"
						>
							Maintenances
						</a> : l’action se termine avec le dernier.
					</p>
				{/if}
			{/if}
			{#if data.next}
				<p class="text-muted">
					Cette action se répète : la suivante sera créée pour le {fullDay(data.next)}.
				</p>
			{:else if data.until}
				<p class="text-muted">
					C’est la dernière fois : la répétition s’arrête le {fullDay(data.until)}.
				</p>
			{/if}
			<FormEnd submit="Enregistrer" back={back[0]} />
		</Form>
	</Card>
{/if}
