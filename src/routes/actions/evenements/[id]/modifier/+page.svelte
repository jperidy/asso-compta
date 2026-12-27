<script lang="ts">
	import { page } from '$app/state';
	import EventFields from '#lib/components/actions/EventFields.svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { daysBetween, plural } from '#lib/domain/actions';
	import { addDays, isIsoDate } from '#lib/domain/dates';
	import { shortDay } from '#lib/domain/day-names';

	let { data } = $props();
	const back = $derived(`/actions/evenements/${data.id}`);
	const mounted = useMounted();
	const lists = $derived(page.form?.lists as Record<string, string[]> | undefined);
	let startDate = $derived(data.values.startDate);
	const days = $derived(
		isIsoDate(startDate ?? '') ? daysBetween(data.values.startDate, startDate) : 0
	);
	// Without JavaScript the new date is not known: the questions are always asked
	const asks = $derived(days !== 0 || !mounted.current);
</script>

<PageHeader
	back={[back, data.values.name]}
	title="Modifier l’événement"
	description="Si la date change, les échéances peuvent suivre."
/>

<Card>
	<Form>
		<EventFields school={data.school} values={data.values} people={data.people} bind:startDate />
		{#if asks && data.moving.length}
			<fieldset class="flex flex-col gap-2">
				<legend class="mb-1 font-medium">
					{plural(data.moving.length, 'échéance')} à décaler avec l’événement{days
						? `, de ${plural(Math.abs(days), 'jour')}`
						: ''}
				</legend>
				<input type="hidden" name="asked" value="1" />
				<ul class="divide-line divide-y">
					{#each data.moving as one (one.id)}
						{@const date = addDays(one.dueDate, days)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-2">
							<span>{one.title}</span>
							<span class="flex items-center gap-2">
								{shortDay(one.dueDate)}
								{#if days}→ <strong>{shortDay(date)}</strong>{/if}
								{#if date < data.today}<Badge tone="bad" text="Déjà passée" />{/if}
							</span>
						</li>
					{/each}
				</ul>
				<label class="flex min-h-11 items-center gap-2">
					<input
						type="checkbox"
						name="shift"
						checked={lists?.asked ? Boolean(lists.shift) : true}
					/>
					Décaler ces échéances. Le travail déjà placé sera à replacer.
				</label>
			</fieldset>
		{/if}
		{#if asks && data.redoable.length}
			<fieldset class="flex flex-col gap-1">
				<legend class="mb-1 font-medium">Déjà faites : à refaire pour la nouvelle date ?</legend>
				{#each data.redoable as one (one.id)}
					<label class="flex min-h-11 items-center gap-2">
						<input
							type="checkbox"
							name="redo"
							value={one.id}
							checked={lists?.redo?.includes(String(one.id)) ?? false}
						/>
						{one.title}
					</label>
				{/each}
			</fieldset>
		{/if}
		<FormEnd submit="Enregistrer" {back} />
	</Form>
</Card>
