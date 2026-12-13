<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { roles } from '#lib/domain/labels';

	let { data } = $props();
	const choices = [
		['', 'Seulement ses propres heures'],
		['BOARD', 'Membre du bureau : tout consulter, déclarer des heures sup'],
		['DIRECTOR', 'Direction : tout consulter et tout modifier']
	];
</script>

<PageHeader
	back={['/temps', 'Temps de travail']}
	title="Qui voit quoi"
	description="Les administrateurs ont tous les droits. Un salarié voit ses heures dès que sa fiche est liée à son compte ; pour qu’il ne voie que cela, donnez-lui le profil « Salarié » dans Réglages > Utilisateurs."
/>

<Card>
	<ul class="divide-line divide-y">
		{#each data.accounts as account (account.id)}
			<li class="py-3">
				<Form class="grid items-end gap-3 sm:grid-cols-[1fr_24rem_auto]">
					<p>
						<strong>{account.name}</strong>
						<span class="text-muted block text-sm">
							{roles[account.role]}{account.employeeName ? `, fiche ${account.employeeName}` : ''}
						</span>
					</p>
					{#if account.role === 'ADMIN'}
						<p class="text-muted sm:col-span-2">Tous les droits</p>
					{:else}
						<input type="hidden" name="user" value={account.id} />
						<label class="flex flex-col gap-1">
							<span class="sr-only">Accès de {account.name}</span>
							<select name="timeAccess" class={fullControl}>
								{#each choices as [value, label] (value)}
									<option {value} selected={account.timeAccess === value}>{label}</option>
								{/each}
							</select>
						</label>
						<div>
							<Button variant="secondary" aria-label="Enregistrer l’accès de {account.name}">
								Enregistrer
							</Button>
						</div>
					{/if}
				</Form>
			</li>
		{/each}
	</ul>
</Card>
