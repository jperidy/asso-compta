<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import AgreementForm from '#lib/components/AgreementForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const agreement = $derived(data.agreement);
	const base = $derived(carry(`/conventions/${agreement.id}`));
	const removable = $derived(!agreement.attachments.length && !agreement.transactions.length);
</script>

<PageHeader back={[base, agreement.title]} title="Modifier la convention" />

<Card>
	<Form action="?/update">
		<AgreementForm contacts={data.contacts} {agreement} />
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={base} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Fin de la convention">
	{#if agreement.cancelledAt}
		<Form action="?/reopen">
			<p>Cette convention est résiliée.</p>
			<div><Button variant="secondary">Rouvrir la convention</Button></div>
		</Form>
	{:else}
		<Confirm
			action="?/cancel"
			label="Résilier la convention"
			explanation="Elle reste consultable avec ses documents et ses opérations, mais n’est plus proposée pour de nouveaux rattachements."
		/>
	{/if}
	{#if removable}
		<Confirm
			action="?/delete"
			label="Supprimer la convention"
			explanation="Elle n’a ni document ni opération : elle disparaît définitivement."
		/>
	{:else}
		<p class="text-muted text-sm">
			Une convention qui a des documents ou des opérations bancaires ne se supprime pas :
			résiliez-la.
		</p>
	{/if}
</Card>
