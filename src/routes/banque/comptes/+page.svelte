<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/banque', 'Banque']} title="Renommer les comptes" />

<Card>
	{#each data.accounts as account (account.id)}
		<Form class="flex flex-wrap items-end gap-3">
			<input type="hidden" name="account" value={account.id} />
			<div class="min-w-64">
				<Field
					label="Compte …{account.number.slice(-4)}"
					name="name"
					value={account.name}
					required
				/>
			</div>
			<div class="pb-1.5">
				<Button variant="secondary" aria-label="Renommer le compte …{account.number.slice(-4)}">
					Renommer
				</Button>
			</div>
		</Form>
	{/each}
</Card>
