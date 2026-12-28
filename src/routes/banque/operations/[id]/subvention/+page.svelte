<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { withOrigin } from '#lib/domain/navigation';

	let { data } = $props();
	const operation = $derived(`/banque/operations/${data.line.id}`);
</script>

<PageHeader
	back={[carry(operation), `Opération du ${formatDate(data.line.date)}`]}
	title="Rattacher à une subvention"
	description="Le rattachement ne passe aucune écriture : l’aide est déjà au compte 131."
/>

<Card>
	<p>{data.line.label} - <Money cents={data.line.amountCents} /></p>
	{#if data.grants.length}
		<ul class="divide-line divide-y" aria-label="Subventions">
			{#each data.grants as grant (grant.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{grant.label}
						<span class="text-muted block text-sm">
							<Money cents={grant.amountCents} /> accordés, <Money cents={grant.receivedCents} /> déjà
							rattachés
						</span>
					</span>
					<Form>
						<input type="hidden" name="grant" value={grant.id} />
						<Button variant="secondary" aria-label="Rattacher à {grant.label}">Rattacher</Button>
					</Form>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune subvention suivie pour le moment.</p>
	{/if}
	<div>
		<Button
			href={withOrigin(`/exports/subventions/nouvelle?ecriture=${data.entry}`, operation)}
			variant={data.grants.length ? 'secondary' : 'primary'}
		>
			Créer la fiche de cette subvention
		</Button>
	</div>
</Card>
