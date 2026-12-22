<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	back={['/reglages', 'Réglages']}
	title="Démarrer ou reprendre l’existant"
	description="Les imports qu’on fait une fois, en arrivant, dans l’ordre conseillé."
/>

<Card title="À faire une fois">
	<ol class="flex list-decimal flex-col gap-4 pl-6">
		{#each data.steps as step (step.id)}
			<li class="pl-2">
				<span class="flex flex-wrap items-center gap-3">
					{#if step.done !== undefined}
						<Badge tone={step.done ? 'good' : 'warning'} text={step.done ? 'Fait' : 'À faire'} />
					{/if}
					<span class="min-w-48 flex-1">
						<strong>{step.label}</strong>
						{#if step.detail}· {step.detail}{/if}
						<span class="text-muted block">{step.about}</span>
					</span>
					<Button href={step.href} variant="secondary">
						Ouvrir<span class="sr-only"> : {step.label}</span>
					</Button>
				</span>
			</li>
		{/each}
	</ol>
</Card>

<Card
	title="À faire régulièrement"
	description="Ces imports ne sont pas des reprises : ils se refont au fil de l’année, depuis leur page."
>
	<ul class="flex flex-col gap-3">
		<li class="flex flex-wrap items-center gap-3">
			<span class="min-w-48 flex-1">
				<strong>Relevé bancaire</strong>
				<span class="text-muted block">
					{data.lastBankDate
						? `Dernière opération connue : ${formatDate(data.lastBankDate)}.`
						: 'Aucune opération importée.'}
				</span>
			</span>
			<Button href="/banque/importer" variant="secondary">
				Importer<span class="sr-only"> un relevé</span>
			</Button>
		</li>
		<li class="flex flex-wrap items-center gap-3">
			<span class="min-w-48 flex-1">
				<strong>Ventes d’un outil externe</strong>
				<span class="text-muted block">
					Les commandes se mettent à jour en réimportant des fichiers récents.
				</span>
			</span>
			<Button href="/ventes/import" variant="secondary">
				Importer<span class="sr-only"> des ventes</span>
			</Button>
		</li>
	</ul>
</Card>
