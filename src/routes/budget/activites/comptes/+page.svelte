<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { data } = $props();

	const names = $derived([...new Set(data.accounts.map((a) => a.activity).filter(Boolean))].sort());
	const back = $derived(`/budget/activites?annee=${data.year}`);
</script>

<PageHeader
	title="Regrouper les comptes"
	description="Donnez le même nom d’activité aux comptes à additionner. Sans nom, le compte garde sa propre ligne."
	back={[back, 'Regroupements de ventes']}
/>

<Card>
	<Form>
		<datalist id="activities">
			{#each names as name (name)}<option value={name}></option>{/each}
		</datalist>
		{#each data.accounts as account (account.code)}
			<label class="grid items-center gap-1 sm:grid-cols-2 sm:gap-4">
				<span>{account.code} · {account.label}</span>
				<input
					name="activity-{account.code}"
					value={account.activity}
					list="activities"
					maxlength="100"
					autocomplete="off"
					aria-label="Regroupement du compte {account.code} · {account.label}"
					class={fullControl}
				/>
			</label>
		{/each}
		<div class="flex flex-wrap gap-2">
			<Button>Enregistrer les activités</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
