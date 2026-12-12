<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const agreement = $derived(data.agreement);
	const back = $derived(carry(`/conventions/${agreement.id}`));
</script>

<PageHeader
	back={[back, agreement.title]}
	title={agreement.settledDate ? 'Rouvrir la convention' : 'Solder la convention'}
/>

{#if agreement.settledDate}
	<Card
		title="Convention soldée le {formatDate(agreement.settledDate)}"
		description="Rouvrir la convention remet ses rappels en route."
	>
		<Form action="?/reopen">
			<div class={actions}>
				<Button>Rouvrir la convention</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
{:else}
	<Card
		title="Clore le suivi"
		description="Une convention soldée n’attend plus rien : ses rappels s’arrêtent. Les opérations rattachées restent consultables."
	>
		<Form action="?/settle">
			<Field label="Date de solde" name="settledDate" type="date" value={data.today} required />
			<Field
				label="Compte rendu remis le"
				name="reportSentDate"
				type="date"
				hint="Facultatif : le compte rendu envoyé au financeur"
				value={agreement.reportSentDate}
			/>
			<div class={actions}>
				<Button>Solder la convention</Button>
				<Button href={back} variant="secondary">Annuler</Button>
			</div>
		</Form>
	</Card>
{/if}
