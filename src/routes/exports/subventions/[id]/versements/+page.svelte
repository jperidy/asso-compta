<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const grant = $derived(data.grant);
</script>

<PageHeader
	back={[carry(`/exports/subventions/${grant.id}`), grant.label]}
	title="Versements de la subvention"
/>

{#if grant.receipts.length}
	<Card title="Déjà rattachés">
		<ul class="divide-line divide-y">
			{#each grant.receipts as row (row.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>{formatDate(row.date)} - {row.label} - <Money cents={row.amountCents} /></span>
					<Confirm
						action="?/unlink"
						label="Détacher"
						context="le versement du {formatDate(row.date)}"
						explanation="L’écriture ne change pas ; elle n’est plus liée à cette subvention."
					>
						<input type="hidden" name="entry" value={row.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
	</Card>
{/if}

<Card
	title="Rattacher un versement"
	description="Les écritures du compte 131 sans subvention : opérations bancaires classées « Subvention d’investissement reçue » et écritures diverses."
>
	{#if data.bookings.length}
		<ul class="divide-line divide-y" aria-label="Versements à rattacher">
			{#each data.bookings as row (row.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>{formatDate(row.date)} - {row.label} - <Money cents={row.amountCents} /></span>
					<Form action="?/link">
						<input type="hidden" name="entry" value={row.id} />
						<Button
							variant="secondary"
							aria-label="Rattacher le versement du {formatDate(row.date)}, {row.label}"
						>
							Rattacher
						</Button>
					</Form>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">
			Aucun versement libre. Classez d’abord l’opération bancaire en « Subvention d’investissement
			reçue ».
		</p>
	{/if}
</Card>
