<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const plural = (n: number) => `${n} adresse${n > 1 ? 's' : ''}`;
</script>

{#snippet choice(name: string, id: number, label: string, count: number, on: boolean, note = '')}
	<li>
		<label class="flex items-start gap-3 py-2.5">
			<input type="checkbox" {name} value={id} checked={on} class="mt-0.5 size-5 shrink-0" />
			<span class="min-w-0 flex-1">
				<span class="font-medium break-words">{label}</span>
				{#if note}<span class="text-muted block text-sm">{note}</span>{/if}
			</span>
			<span class="text-muted shrink-0 text-sm tabular-nums">{plural(count)}</span>
		</label>
	</li>
{/snippet}

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Choisir le public"
	description="Cochez une ou plusieurs lignes : une adresse présente plusieurs fois ne reçoit qu’un message."
/>
<Form>
	<!-- Enter uses the first button of the form, which must not be one that leaves to create something -->
	<button hidden aria-label="Valider le public"></button>
	<div class="grid items-start gap-4 lg:grid-cols-2">
		<Card title="Listes de diffusion" description="Des personnes choisies une par une.">
			{#if data.lists.length}
				<ul class="divide-line divide-y">
					{#each data.lists as list (list.id)}
						{@render choice(
							'list',
							list.id,
							list.name,
							list.addresses,
							data.chosen.lists.includes(list.id)
						)}
					{/each}
				</ul>
			{:else}
				<p class="text-muted">Aucune liste.</p>
			{/if}
			<div><Button variant="secondary" name="creer" value="liste">Créer une liste</Button></div>
		</Card>
		<Card
			title="Audiences"
			description="Tous ceux qui remplissent des critères, au jour de l’envoi."
		>
			{#if data.audiences.length}
				<ul class="divide-line divide-y">
					{#each data.audiences as audience (audience.id)}
						{@render choice(
							'audience',
							audience.id,
							audience.name,
							audience.count,
							data.chosen.audiences.includes(audience.id),
							audience.summary
						)}
					{/each}
				</ul>
			{:else}
				<p class="text-muted">Aucune audience.</p>
			{/if}
			<div>
				<Button variant="secondary" name="creer" value="audience">Créer une audience</Button>
			</div>
		</Card>
	</div>
	<div class={actions}>
		<Button>Valider le public</Button>
		<Button variant="secondary" href="/communication/{data.id}">Annuler</Button>
	</div>
</Form>
