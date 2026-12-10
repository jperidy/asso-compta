<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const ready = $derived(data.checklist.every((item) => item.ok));
</script>

<PageHeader
	back={[`/exports?exercice=${data.year.id}`, 'Comptabilité']}
	title="Clôturer l’exercice {data.year.label}"
/>

<Card
	title="Liste de contrôle"
	description="Chaque point doit être réglé avant la clôture. Le cabinet peut travailler avant : un export provisoire est possible à tout moment."
>
	<ul class="flex flex-col gap-3">
		{#each data.checklist as item (item.id)}
			<li class="flex flex-wrap items-center gap-3">
				<Badge tone={item.ok ? 'good' : 'warning'} text={item.ok ? 'Fait' : 'À faire'} />
				<span class="flex-1"><strong>{item.label}</strong> · {item.detail}</span>
				{#if !item.ok}<Button href={item.href} variant="secondary">Traiter</Button>{/if}
			</li>
		{/each}
	</ul>
</Card>

<Card
	title="Clôture définitive"
	description="L’exercice ne se rouvre pas. Une erreur découverte plus tard se corrige par une écriture au premier jour de l’exercice ouvert. Le report à nouveau est passé automatiquement."
>
	<Form>
		<input type="hidden" name="year" value={data.year.id} />
		<Field
			label="Pour confirmer, tapez {data.year.label}"
			name="confirmation"
			autocomplete="off"
			required
		/>
		<div>
			<Button variant="danger" disabled={!ready}>Clôturer l’exercice</Button>
		</div>
	</Form>
</Card>
