<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import { formatDate, today } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
	title="Mouvement entre la caisse et la banque"
/>

{#if data.suggestions.length}
	<Card
		title="Opérations bancaires à valider ({data.suggestions.length})"
		description="Ces opérations du relevé ressemblent à un dépôt ou un retrait d’espèces (versement, dépôt à l’automate, retrait…). Une opération qui crédite le compte est un dépôt de la caisse vers la banque ; celle qui le débite, un retrait vers la caisse. Valider ne crée pas de doublon : l’opération du relevé devient elle-même le mouvement."
	>
		<ul class="divide-line max-h-96 divide-y overflow-y-auto">
			{#each data.suggestions as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(line.date)} - {line.label} : <Money cents={line.amountCents} />
						<span class="text-muted block text-sm">
							{line.amountCents > 0
								? 'Dépôt de la caisse vers la banque'
								: 'Retrait vers la caisse'}
							{#if line.history}- historique repris : identifiée seulement, sans écriture{/if}
						</span>
					</span>
					<span class="flex items-center gap-3">
						<a href="/banque/operations/{line.id}">
							Voir<span class="sr-only"> : {line.label}</span>
						</a>
						<Form action="?/validate">
							<input type="hidden" name="line" value={line.id} />
							<Button variant="secondary" aria-label="Valider : {line.label}">Valider</Button>
						</Form>
						<Form action="?/refuse">
							<input type="hidden" name="line" value={line.id} />
							<Button variant="secondary" aria-label="Ce n’est pas de l’espèce : {line.label}">
								Pas des espèces
							</Button>
						</Form>
					</span>
				</li>
			{/each}
		</ul>
		<Form action="?/validateAll">
			<Button>Tout valider ({data.suggestions.length})</Button>
		</Form>
	</Card>
{/if}

<Card title="Enregistrer un mouvement à la main">
	<Form action="?/save">
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Date" name="date" type="date" max={today()} value={today()} required />
			<Field label="Montant (€)" name="amount" format="decimal" required />
			<Field
				label="Libellé"
				name="label"
				placeholder="Ex. Dépôt à la banque, retrait de monnaie"
				value="Dépôt d’espèces"
				required
			/>
			<Field
				label="Sens"
				name="direction"
				options={[
					['deposit', 'De la caisse vers la banque'],
					['withdrawal', 'De la banque vers la caisse']
				]}
			/>
		</div>
		<div class={actions}>
			<Button>Enregistrer le mouvement</Button>
			<Button href="/caisse" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

{#if data.refused.length}
	<Card
		title="Propositions refusées ({data.refused.length})"
		description="Ces opérations ne sont plus proposées comme mouvements de caisse."
	>
		<ul class="divide-line max-h-96 divide-y overflow-y-auto">
			{#each data.refused as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(line.date)} - {line.label} : <Money cents={line.amountCents} />
					</span>
					<Form action="?/propose">
						<input type="hidden" name="line" value={line.id} />
						<Button variant="secondary" aria-label="Proposer à nouveau : {line.label}">
							Proposer à nouveau
						</Button>
					</Form>
				</li>
			{/each}
		</ul>
	</Card>
{/if}

{#if data.history.length}
	<Card
		title="Historique identifié ({data.history.length})"
		description="Opérations reprises de l’historique, reconnues comme dépôts ou retraits d’espèces. Elles ne comptent pas dans le solde de la caisse."
	>
		<ul class="divide-line max-h-96 divide-y overflow-y-auto">
			{#each data.history as line (line.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(line.date)} - {line.label} - <Money cents={line.amountCents} />
					</span>
					<Form action="?/clear">
						<input type="hidden" name="line" value={line.id} />
						<Button variant="secondary" aria-label="Retirer l’identification : {line.label}">
							Retirer
						</Button>
					</Form>
				</li>
			{/each}
		</ul>
		{#if data.bookable}
			<p>
				{data.bookable} de ces opérations tombent dans un exercice ouvert. Les comptabiliser en caisse
				écrit leur côté caisse en face du compte d’attente 471 (la banque n’est pas touchée, son historique
				est déjà dans le solde) : le solde de la caisse en tient alors compte.
			</p>
			<Form action="?/bookHistory">
				<Button>Comptabiliser en caisse ({data.bookable})</Button>
			</Form>
		{/if}
	</Card>
{/if}

<Card
	title="Mouvements déjà enregistrés"
	description="Les dépôts et retraits entre la caisse et la banque, les plus récents d’abord."
>
	{#if data.movements.length}
		<ul class="divide-line max-h-96 divide-y overflow-y-auto">
			{#each data.movements as m (m.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<span>
						{formatDate(m.date)} - {m.label}
						<span class="text-muted block text-sm">
							{m.kind === 'withdrawal'
								? 'De la banque vers la caisse'
								: 'De la caisse vers la banque'}
							{#if m.sourceType === 'BANK'}- opération du relevé{/if}
						</span>
					</span>
					<Money cents={Math.abs(m.cents)} />
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Aucun mouvement enregistré.</p>
	{/if}
</Card>
