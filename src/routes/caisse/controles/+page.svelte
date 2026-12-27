<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const controls = $derived(data.controls);
	const write = $derived(access.write);
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
	title="Contrôles de la caisse"
	description="Tout ce qui attend une explication. Au-delà de {controls.days} jours, le mouvement passe en alerte."
/>

{#snippet movements(rows: typeof controls.entries)}
	<ul class="flex flex-col gap-2">
		{#each rows as row (row.id)}
			<li class="flex flex-wrap items-center gap-3">
				<span class="flex-1">{formatDate(row.date)} · {row.label}</span>
				{#if row.late}<Badge tone="bad" text="En retard" />{/if}
				<Money cents={Math.abs(row.cents)} />
				{#if write}
					<Button
						href="/caisse/{row.sourceId}/rattacher?origine=/caisse/controles"
						variant="secondary"
					>
						Rattacher<span class="sr-only"> {row.label}</span>
					</Button>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Card title="Entrées sans pièce ({controls.entries.length})">
	{#if controls.entries.length}{@render movements(controls.entries)}{:else}
		<p class="text-muted">Aucune entrée en attente.</p>
	{/if}
</Card>

<Card title="Sorties sans pièce ({controls.exits.length})">
	{#if controls.exits.length}{@render movements(controls.exits)}{:else}
		<p class="text-muted">Aucune sortie en attente.</p>
	{/if}
</Card>

<Card
	title="Versements ou retraits à retrouver en banque ({controls.waitingBank.length})"
	description="Lignes du relevé qui ressemblent à un mouvement d’espèces et n’ont pas encore été traitées."
>
	{#if controls.waitingBank.length}
		<ul class="flex flex-col gap-2">
			{#each controls.waitingBank as line (line.id)}
				<li class="flex flex-wrap items-center gap-3">
					<a class="flex-1" href="/banque/operations/{line.id}">
						{formatDate(line.date)} · {line.label}
					</a>
					{#if line.late}<Badge tone="bad" text="En retard" />{/if}
					<Money cents={line.amountCents} />
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Rien à retrouver.</p>
	{/if}
</Card>

<Card
	title="Saisis à la main, absents du relevé ({controls.unseen.length})"
	description="Dépôts et retraits que vous avez saisis et qu’aucune opération de la banque n’a confirmés. Au-delà de 30 jours, vérifiez le montant, la date et le bordereau, ou importez le relevé."
>
	{#if controls.unseen.length}
		<ul class="flex flex-col gap-2">
			{#each controls.unseen as move (move.operationId)}
				<li class="flex flex-wrap items-center gap-3">
					<a class="flex-1" href="/operations/{move.operationId}">
						{formatDate(move.date)} · {move.label}
					</a>
					{#if move.late}<Badge tone="bad" text="En retard" />{/if}
					<Money cents={move.amountCents} />
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Tous retrouvés.</p>
	{/if}
</Card>

<Card title="Écarts de comptage non expliqués ({controls.unexplainedCounts.length})">
	{#if controls.unexplainedCounts.length}
		<ul class="flex flex-col gap-2">
			{#each controls.unexplainedCounts as count (count.id)}
				<li class="flex flex-wrap items-center gap-3">
					<a class="flex-1" href="/caisse/comptage/{count.id}">
						Comptage du {formatDate(count.date)}
					</a>
					<Money cents={count.gapCents} />
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Tous les écarts sont expliqués.</p>
	{/if}
</Card>
