<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const line = $derived(data.line);
</script>

<PageHeader
	back={[carry(`/banque/operations/${line.id}`), 'Opération bancaire']}
	title="Convention de cette opération"
/>

<Card>
	<p>
		{formatDate(line.date)} - {line.label} - <Money cents={line.amountCents} />
	</p>
	{#if line.agreement}
		<p>Rattachée à <a href="/conventions/{line.agreement.id}">{line.agreement.title}</a>.</p>
		<Confirm
			action="?/unlink"
			label="Détacher de la convention"
			explanation="L’opération reste telle qu’elle est dans la banque ; elle n’est plus liée à la convention."
		/>
	{:else if data.agreements.length}
		<Form action="?/link">
			<Field
				label="Convention"
				name="agreement"
				options={[
					['', 'Choisir une convention'],
					...data.agreements.map((a): [number, string] => [
						a.id,
						[a.title, a.contact, a.reference].filter(Boolean).join(' - ')
					])
				]}
				hint="Seules les conventions de même sens que l’opération sont proposées"
			/>
			<div class={actions}>
				<Button>Rattacher</Button>
				<Button href={carry(`/banque/operations/${line.id}`)} variant="secondary">Annuler</Button>
			</div>
		</Form>
	{:else}
		<p class="text-muted">
			Aucune convention ouverte ne correspond. <a href="/conventions/nouvelle">En ajouter une</a>.
		</p>
	{/if}
</Card>
