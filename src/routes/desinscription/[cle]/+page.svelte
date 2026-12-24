<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data, form } = $props();
	const done = $derived(form && 'done' in form ? form.done : undefined);
	const unsubscribed = $derived(
		done === 'unsubscribed' || (data.unsubscribed && done !== 'resubscribed')
	);
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<PageHeader title="Désinscription : {data.organization.name}" />

{#if !data.valid}
	<Card title="Lien non valable">
		<p>
			Ce lien de désinscription n’est pas valable. Écrivez-nous en répondant à l’un de nos messages
			: nous vous désinscrirons.
		</p>
	</Card>
{:else if unsubscribed}
	<Card title="Vous êtes désinscrit·e">
		<p role="status">
			{#if data.masked}L’adresse <strong>{data.masked}</strong> ne recevra plus aucune communication
				de {data.organization.name}.{:else}Vous ne recevrez plus aucune communication.{/if}
		</p>
		{#if !data.test}
			<Form action="?/resubscribe">
				<p class="text-muted">Vous vous êtes trompé·e ?</p>
				<div><Button variant="secondary">Me réinscrire</Button></div>
			</Form>
		{/if}
	</Card>
{:else}
	<Card title="Se désinscrire de toutes nos communications ?">
		{#if data.test}
			<p>Ceci est un test : le bouton ne désinscrit personne.</p>
		{:else}
			<p>
				L’adresse <strong>{data.masked}</strong> ne recevra plus aucun message de {data.organization
					.name} (informations, stages, invitations). Les messages liés à une demande de votre part (mot
				de passe, reçu) ne sont pas concernés.
			</p>
		{/if}
		<Form action="?/unsubscribe">
			<div><Button>Me désinscrire de toutes les communications</Button></div>
		</Form>
	</Card>
{/if}
