<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { task } from '#lib/components/actions/links';

	let { data } = $props();
</script>

<PageHeader
	back={['/actions', 'Mon agenda']}
	title="Résumé de la semaine"
	description="Envoyé par e-mail chaque lundi matin, aussi aux personnes sans compte. Aperçu avec la situation du jour."
/>

{#if data.people.length}
	<FilterForm>
		<FilterSelect label="Résumé de" name="personne" options={data.people} value={data.person} />
	</FilterForm>
{/if}

{#if !data.configured}
	<p>L’envoi d’e-mails n’est pas réglé : le résumé se lit seulement ici.</p>
{:else if !data.email}
	<p>Aucune adresse e-mail : rien n’est envoyé à cette personne.</p>
{:else if !data.receives && !data.own}
	<p>Cette personne ne reçoit pas le résumé par e-mail.</p>
{/if}

<Card title={data.summary.subject}>
	<p>{data.summary.greeting}</p>
	{#each data.summary.sections as section (section.title)}
		<section>
			<h3 class="font-semibold">{section.title}</h3>
			<ul class="divide-line divide-y">
				{#each section.lines as line, index (index)}
					<li class="py-2">
						{#if line.href}
							<a href={task(line.href)}>{line.title}</a>
						{:else}
							<strong class="font-medium">{line.title}</strong>
						{/if}
						<p class="text-muted text-sm">{line.detail}</p>
					</li>
				{/each}
			</ul>
			{#if section.more}<p class="text-sm">{section.more}</p>{/if}
		</section>
	{:else}
		<p>Rien de prévu ni en retard. Dans ce cas, aucun e-mail n’est envoyé.</p>
	{/each}
	{#if data.summary.closing}<p>{data.summary.closing}</p>{/if}
</Card>

{#if data.own}
	<Form>
		<input type="hidden" name="receives" value={data.receives ? '' : '1'} />
		<p>
			{data.receives
				? data.configured
					? 'Vous recevez ce résumé par e-mail.'
					: 'Vous le recevrez par e-mail quand l’envoi sera réglé.'
				: 'Vous ne recevez pas ce résumé par e-mail.'}
		</p>
		<div>
			<Button variant="secondary">
				{data.receives ? 'Ne plus le recevoir' : 'Le recevoir chaque lundi'}
			</Button>
		</div>
	</Form>
{/if}
