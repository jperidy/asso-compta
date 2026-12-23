<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { linkRef } from '#lib/domain/integrity';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	let note = $state('');
</script>

<PageHeader
	title="Cohérence des écritures"
	description="Vérifie que la comptabilité est cohérente : écritures équilibrées, paiements, numérotation."
/>

<p class="flex flex-wrap gap-3">
	<Button variant="secondary" href="/reglages/controles/fichiers">Contrôler les fichiers</Button>
</p>

{#if data.report.findings.length === 0}
	<Card title="Tout est cohérent">
		<p>Aucune anomalie détectée dans vos données.</p>
	</Card>
{:else}
	{#each data.report.findings as finding (finding.code)}
		<Card title="{finding.title} ({finding.count})">
			<p>
				<Badge
					tone={finding.severity === 'error' ? 'bad' : 'warning'}
					text={finding.severity === 'error' ? 'Anomalie' : 'À surveiller'}
				/>
			</p>
			<p>{finding.advice}</p>
			<ul class="list-disc pl-5 text-sm">
				{#each finding.refs as ref (ref)}
					<li>
						{#each linkRef(ref) as part, index (part.text)}
							{#if index > 0},
							{/if}
							{#if part.href}<a href={part.href} class="text-primary underline">{part.text}</a>
							{:else}{part.text}{/if}
						{/each}
					</li>
				{/each}
			</ul>
			{#if finding.fixes.length}
				<p class="flex flex-wrap gap-3">
					{#each finding.fixes as fix (fix.href)}
						<Button variant="secondary" href={fix.href}>{fix.label}</Button>
					{/each}
				</p>
			{/if}
			{#if finding.count > finding.refs.length}
				<p class="text-muted text-sm">Et {finding.count - finding.refs.length} autre(s).</p>
			{/if}
		</Card>
	{/each}

	<Card
		title="Envoyer un rapport au mainteneur"
		description="Le rapport ne contient ni nom, ni libellé, ni montant : seulement des numéros techniques. Rien n’est envoyé sans votre clic."
	>
		<details>
			<summary>Voir exactement ce qui serait envoyé</summary>
			<pre class="bg-surface mt-2 overflow-x-auto rounded-lg p-3 text-xs">{data.report.text}</pre>
		</details>
		<Form action="?/send">
			<Field
				label="Un message pour le mainteneur (facultatif)"
				name="note"
				placeholder="Ex. ce que vous faisiez quand l’anomalie est apparue"
				multiline
				bind:value={note}
			/>
			<div class={actions}>
				{#if data.canSend}
					<Button>J’accepte d’envoyer ce rapport</Button>
				{/if}
				<Button
					variant="secondary"
					href="/reglages/controles/rapport?note={encodeURIComponent(note)}"
				>
					Télécharger le rapport
				</Button>
			</div>
			{#if !data.canSend}
				<p class="text-muted text-sm">
					{data.hasMaintainer
						? 'L’envoi d’e-mails n’est pas configuré (Réglages, E-mail) :'
						: 'Aucune adresse de mainteneur n’est configurée :'}
					téléchargez le rapport et transmettez-le vous-même.
				</p>
			{/if}
		</Form>
	</Card>
{/if}
