<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/communication/audiences', 'Audiences']} title="Groupe « {data.group.name} »" />

<Card title="Membres">
	<ul class="divide-line divide-y">
		{#each data.members as member (member.id)}
			<li class="flex flex-wrap items-center justify-between gap-2 py-2">
				<span>
					{member.name} <span class="text-muted text-sm">{member.email || 'sans adresse'}</span>
				</span>
				<Confirm
					label="Retirer"
					context={member.name}
					explanation="La personne reste dans le registre."
					action="?/remove"
				>
					<input type="hidden" name="id" value={member.id} />
				</Confirm>
			</li>
		{:else}
			<li class="text-muted py-2">Personne pour le moment.</li>
		{/each}
	</ul>
</Card>

<Card title="Ajouter quelqu’un">
	<form method="GET" class="flex flex-wrap items-end gap-3">
		<Field label="Nom ou prénom" name="q" value={data.q} />
		<Button variant="secondary">Chercher</Button>
	</form>
	{#if data.q}
		<ul class="divide-line divide-y">
			{#each data.found as person (person.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2">
					<span>
						{person.name} <span class="text-muted text-sm">{person.email || 'sans adresse'}</span>
					</span>
					<Form action="?/add" class="contents">
						<input type="hidden" name="id" value={person.id} /><Button variant="secondary">
							Ajouter {person.name}
						</Button>
					</Form>
				</li>
			{:else}
				<li class="text-muted py-2">Personne ne correspond.</li>
			{/each}
		</ul>
	{/if}
</Card>

<Card title="Renommer">
	<Form action="?/rename">
		<Field label="Nom du groupe" name="name" value={data.group.name} required />
		<div class={actions}><Button>Renommer</Button></div>
	</Form>
</Card>
