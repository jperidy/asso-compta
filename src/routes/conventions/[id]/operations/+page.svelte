<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const agreement = $derived(data.agreement);
</script>

<PageHeader
	back={[carry(`/conventions/${agreement.id}`), agreement.title]}
	title="Opérations bancaires de la convention"
	description={agreement.incoming
		? 'Les versements reçus au titre de cette convention.'
		: 'Les sommes versées au titre de cette convention.'}
/>

{#if agreement.transactions.length}
	<Card title="Déjà rattachées">
		<ul class="divide-line divide-y">
			{#each agreement.transactions as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a>
						- <Money cents={Math.abs(line.amountCents)} />
					</span>
					<Confirm
						action="?/unlink"
						label="Détacher"
						context="l’opération du {formatDate(line.date)}"
						explanation="L’opération reste telle qu’elle est dans la banque ; elle n’est plus liée à la convention."
					>
						<input type="hidden" name="line" value={line.id} />
					</Confirm>
				</li>
			{/each}
		</ul>
	</Card>
{/if}

<Card
	title="Rattacher une opération"
	description="Les opérations du relevé pas encore rattachées à une convention, les plus probables d’abord (nom de l’organisme, numéro de convention)."
>
	<FilterForm submit="Chercher">
		<label class="flex flex-col gap-1">
			<span class="font-medium">Libellé ou montant</span>
			<input
				type="search"
				name="recherche"
				class={fullControl}
				placeholder="Ex. nom du financeur ou 1500,00"
				defaultValue={data.search}
			/>
		</label>
	</FilterForm>
	{#if data.lines.length}
		<ul
			class="divide-line max-h-[32rem] divide-y overflow-y-auto"
			aria-label="Opérations bancaires"
		>
			{#each data.lines as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						<a href="/banque/operations/{line.id}">{formatDate(line.date)} - {line.label}</a>
						<span class="text-muted block text-sm">
							<Money cents={Math.abs(line.amountCents)} />
							{#if line.planned}- montant d’un versement prévu{/if}
							{#if line.cited}- numéro de convention retrouvé dans le libellé{/if}
							{#if line.named}- nom de l’organisme retrouvé dans le libellé{/if}
						</span>
					</span>
					{#if !agreement.cancelledAt}
						<Form action="?/link">
							<input type="hidden" name="line" value={line.id} />
							<Button
								variant="secondary"
								aria-label="Rattacher l’opération du {formatDate(line.date)}, {line.label}"
							>
								Rattacher
							</Button>
						</Form>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucune opération disponible.</p>
	{/if}
</Card>
