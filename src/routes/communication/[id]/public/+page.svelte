<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Choisir le public"
/>
<Card
	description="Cochez une ou plusieurs audiences : leurs adresses sont réunies, une adresse partagée par une famille ne reçoit qu’un message. Vous pourrez retirer ou ajouter des personnes à l’étape suivante, sans toucher aux audiences."
>
	<Form>
		<ul class="divide-line divide-y">
			{#each data.audiences as audience (audience.id)}
				<li class="py-2">
					<label class="flex items-start gap-3">
						<input
							type="checkbox"
							name="audience"
							value={audience.id}
							checked={data.chosen.includes(audience.id)}
							class="mt-1.5 size-5"
						/>
						<span>
							<span class="font-medium">{audience.name}</span>
							<span class="text-muted ml-2 text-sm">
								{audience.count} adresse{audience.count > 1 ? 's' : ''}
							</span>
							<span class="text-muted block text-sm">{audience.summary}</span>
						</span>
					</label>
				</li>
			{:else}
				<li class="text-muted">Aucune audience.</li>
			{/each}
		</ul>
		<p><a href="/communication/audiences/nouvelle">Créer une audience</a></p>
		<div class={actions}>
			<Button>Valider le public</Button>
			<Button variant="secondary" href="/communication/{data.id}">Annuler</Button>
		</div>
	</Form>
</Card>
