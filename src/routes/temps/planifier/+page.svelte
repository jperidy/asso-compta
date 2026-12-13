<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data, form } = $props();
	const week = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
	const usual = ['', '7', '7', '7', '7', '7', ''];
</script>

<PageHeader
	back={[`/temps?annee=${data.year}`, 'Équipe']}
	title="Planifier une période"
	description="Décrivez une semaine type, appliquez-la à une saison, recommencez pour la saison suivante. Une semaine particulière se retouche ensuite depuis la fiche de la personne."
/>

<Card>
	<Form>
		{#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
		<fieldset class="flex flex-col gap-2">
			<legend class="font-semibold">Pour qui</legend>
			{#each data.employees as employee (employee.id)}
				<label class="flex min-h-11 items-center gap-3">
					<input type="checkbox" name="employee" value={employee.id} />
					{employee.name}
				</label>
			{:else}
				<p class="text-muted">Ajoutez d’abord des personnes à l’équipe.</p>
			{/each}
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Du" name="from" type="date" value="{data.year}-01-01" required />
			<Field label="Au" name="to" type="date" value="{data.year}-12-31" required />
		</div>
		<fieldset>
			<legend class="font-semibold">Semaine type, en heures</legend>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3">
				{#each week as day, index (day)}
					<Field label={day} name="day{index}" value={usual[index]} />
				{/each}
			</div>
		</fieldset>
		<label class="flex gap-3">
			<input type="checkbox" name="skipHolidays" checked />
			<span>Ne rien prévoir les jours fériés</span>
		</label>
		<p class="text-muted text-sm">
			Le prévisionnel de la période est remplacé. Les heures déjà faites et les congés restent.
		</p>
		<div><Button>Appliquer à la période</Button></div>
	</Form>
</Card>
