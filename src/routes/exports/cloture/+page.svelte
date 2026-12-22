<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { blocking, kindOf, nextStep } from '#lib/domain/closing';

	let { data } = $props();
	const ready = $derived(blocking(data.checklist).length === 0);
	const next = $derived(nextStep(data.checklist));

	const badge = (item: (typeof data.checklist)[number]) => {
		if (kindOf(item) === 'info') return ['neutral', 'Pour mémoire'] as const;
		if (item.ok) return ['good', 'Fait'] as const;
		return kindOf(item) === 'advisory'
			? (['info', 'À vérifier'] as const)
			: (['warning', 'À faire'] as const);
	};
</script>

<PageHeader
	back={[`/exports?exercice=${data.year.id}`, 'Comptabilité']}
	title="Clôturer l’exercice {data.year.label}"
/>

<Card
	title="Les étapes, dans l’ordre"
	description="De la saisie au verrouillage. « À faire » bloque la clôture ; « À vérifier » mérite un regard mais peut rester vide ; le cabinet peut travailler avant : un export provisoire est possible à tout moment."
>
	{#if next}
		<p role="status" class="bg-surface rounded-md p-3">
			Prochaine étape : <strong>{next.label}</strong> · {next.detail}
			<a class="ml-2" href={next.href}>Ouvrir</a>
		</p>
	{:else}
		<p role="status" class="bg-surface rounded-md p-3">
			Toutes les étapes sont faites : l’exercice peut être clôturé.
		</p>
	{/if}
	<ol class="flex list-decimal flex-col gap-3 pl-6">
		{#each data.checklist as item (item.id)}
			{@const [tone, text] = badge(item)}
			<li class="pl-2" aria-current={next?.id === item.id ? 'step' : undefined}>
				<span class="flex flex-wrap items-center gap-3">
					<Badge {tone} {text} />
					<span class="flex-1"><strong>{item.label}</strong> · {item.detail}</span>
					{#if !item.ok || kindOf(item) === 'info'}
						<Button href={item.href} variant="secondary">
							{kindOf(item) === 'info' ? 'Voir' : 'Traiter'}<span class="sr-only">
								: {item.label}
							</span>
						</Button>
					{/if}
				</span>
			</li>
		{/each}
	</ol>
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
