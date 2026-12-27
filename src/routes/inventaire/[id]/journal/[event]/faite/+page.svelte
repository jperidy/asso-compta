<script lang="ts">
	import { isEnabled } from '#lib/domain/modules';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import { actions } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const item = $derived(data.item);
	const event = $derived(data.event);
	const back = $derived(origin() ?? `/inventaire/${item.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : item.name]}
	title="Noter comme faite"
	description="{event.label} · {item.name} · prévue le {formatDate(event.date)}"
/>

<Card>
	<Form>
		<div class="grid items-start gap-4 sm:grid-cols-2">
			<Field
				label="Faite le"
				name="date"
				type="date"
				max={data.today}
				value={data.today}
				required
			/>
			<Field
				label="Coût (€)"
				name="cost"
				format="decimal"
				hint={data.others.length ? `Compté sur ${item.name}` : undefined}
			/>
		</div>
		<Field label="Précisions" name="notes" value={event.notes} multiline />
		{#if data.others.length}
			<label class="flex items-start gap-2">
				<input type="checkbox" name="together" class="mt-1 size-5" />
				<span>
					{data.others.length > 1
						? `Faite aussi sur les ${data.others.length} autres matériels prévus ce jour-là`
						: 'Faite aussi sur l’autre matériel prévu ce jour-là'}
					<span class="text-muted block text-sm">{data.others.join(', ')}</span>
				</span>
			</label>
		{/if}
		{#if event.action && isEnabled('/actions', page.data.disabledModules ?? [])}
			<p class="text-muted">
				Cette maintenance est confiée à quelqu’un dans Équipe : son action sera terminée aussi.
			</p>
		{/if}
		<div class={actions}>
			<Button>C’est fait</Button>
			<Button name="next" value="search" variant="secondary">
				C’est fait, chercher la facture
			</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
