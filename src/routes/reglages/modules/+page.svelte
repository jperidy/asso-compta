<script lang="ts">
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Modules" />
<SettingsNav />

<Card
	title="Parties de l’application"
	description="Désactivez ce dont l’association n’a pas besoin : les menus et les pages disparaissent, les données restent. Dépenses, ventes, contacts, comptabilité et réglages sont toujours présents."
>
	<Form action="?/save">
		<fieldset class="flex flex-col gap-3">
			<legend class="font-medium">Modules actifs</legend>
			{#each data.modules as module (module.id)}
				<label class="flex gap-3">
					<input
						type="checkbox"
						name="module"
						value={module.id}
						checked={!data.disabled.includes(module.id)}
					/>
					<span>
						<span class="font-medium">{module.label}</span><br />
						<span class="text-muted">{module.description}</span>
					</span>
				</label>
			{/each}
		</fieldset>
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>
