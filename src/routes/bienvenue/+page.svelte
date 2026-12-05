<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import DocumentFields from '#lib/components/organization/DocumentFields.svelte';
	import IdentityFields from '#lib/components/organization/IdentityFields.svelte';
	import LogoFields from '#lib/components/organization/LogoFields.svelte';
	import MailFields from '#lib/components/organization/MailFields.svelte';
	import NumberingFields from '#lib/components/organization/NumberingFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();

	const steps = [
		['association', 'Association', 'Obligatoire'],
		['documents', 'Devis et factures', 'Obligatoire'],
		['logo', 'Logo', 'Facultatif'],
		['email', 'E-mail', 'Facultatif'],
		['numerotation', 'Numérotation', 'Facultatif']
	] as const;
	const index = $derived(steps.findIndex(([key]) => key === data.step));
	const skip = $derived(`/bienvenue?etape=${steps[index + 1]?.[0] ?? 'fin'}`);
</script>

<PageHeader
	title="Bienvenue"
	description={index >= 0
		? `Étape ${index + 1} sur ${steps.length} : ${steps[index]![2].toLowerCase()}`
		: 'Tout est prêt'}
/>

<ol class="grid grid-cols-5 gap-2" aria-label="Étapes">
	{#each steps as [key, label], position (key)}
		<li aria-current={key === data.step ? 'step' : undefined}>
			<span
				class={[
					'block h-1.5 rounded-full',
					index < 0 || position <= index ? 'bg-primary' : 'bg-slate-300'
				]}
			></span>
			<span class="sr-only sm:not-sr-only sm:text-muted sm:mt-1 sm:block sm:text-xs">{label}</span>
		</li>
	{/each}
</ol>

{#key data.step}
	<Card title={index >= 0 ? steps[index]![1] : 'Terminer'}>
		{#if data.step === 'fin'}
			<p>
				Les informations obligatoires sont enregistrées. Tout reste modifiable dans les réglages.
			</p>
			<Form action="?/finish"><Button>Accéder à l’application</Button></Form>
		{:else}
			<Form action="?/{data.step}" upload={data.step === 'logo'}>
				{#if data.step === 'association'}
					<IdentityFields organization={data.organization} />
				{:else if data.step === 'documents'}
					<DocumentFields organization={data.organization} />
				{:else if data.step === 'logo'}
					<LogoFields logoUrl={data.organization.logoUrl} />
				{:else if data.step === 'email'}
					<MailFields organization={data.organization} />
				{:else}
					<NumberingFields year={data.year} />
				{/if}
				<div class="flex flex-wrap justify-between gap-2">
					{#if index > 1}<a class={button} href={skip}>Passer cette étape</a>{:else}<span
						></span>{/if}
					<Button>Enregistrer et continuer</Button>
				</div>
			</Form>
		{/if}
	</Card>
{/key}

<form method="POST" action="/deconnexion" class="text-center">
	<button class="text-muted text-sm underline">Se déconnecter</button>
</form>
