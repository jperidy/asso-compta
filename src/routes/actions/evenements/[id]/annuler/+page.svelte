<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(`/actions/evenements/${data.id}`);
</script>

{#snippet list(title: string, items: string[])}
	{#if items.length}
		<div>
			<p class="font-medium">{title}</p>
			<ul class="list-disc pl-5">
				{#each items as item, index (index)}<li>{item}</li>{/each}
			</ul>
		</div>
	{/if}
{/snippet}

<PageHeader back={[back, data.name]} title="Annuler l’événement" description={data.name} />

<Card>
	<Form>
		<Field label="Pourquoi ?" name="reason" required maxlength={300} />
		{@render list('Ces actions seront annulées :', data.dropped)}
		{@render list('Celles-ci concernent du matériel et resteront à faire :', data.kept)}
		{#if data.repeated}
			<p>Pour celles qui se répètent, la suivante est créée quand même.</p>
		{/if}
		<FormEnd submit="Annuler l’événement" {back} danger />
	</Form>
</Card>
