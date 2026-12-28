<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import CandidatePicker from '#lib/components/CandidatePicker.svelte';
	import BankStatus from '#lib/components/BankStatus.svelte';
	import TargetFields from '#lib/components/TargetFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { suggestPattern, whyProposed } from '#lib/domain/bank';
	import { carry, here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';
	import { formatDate } from '#lib/domain/dates';
	import { isEnabled } from '#lib/domain/modules';
	import { receiptMethods } from '#lib/domain/labels';

	import { page } from '$app/state';

	let { data } = $props();
	const mounted = useMounted();
	let remember = $state(false);

	const incoming = $derived(data.line.amountCents > 0);
	const links = {
		purchase: (key: string) => `/depenses/${key.split(':')[1]}`,
		sale: (key: string) => `/ventes/${key.split(':')[1]}`,
		operation: () => '/operations'
	};
	const href = (key: string) => links[key.split(':')[0] as keyof typeof links](key);
</script>

{#snippet history()}
	{#if data.history.length}
		<p class="font-medium">Journal :</p>
		<ul class="list-disc pl-5">
			{#each data.history as item (item.id)}
				<li>
					{item.at.toLocaleString('fr-FR', {
						dateStyle: 'short',
						timeStyle: 'short'
					})}{item.userName ? `, ${item.userName}` : ''} : {item.detail}
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<PageHeader
	back={[data.back, 'Opérations bancaires']}
	title="Opération du {formatDate(data.line.date)}"
></PageHeader>

<Card>
	<p class="font-medium">{data.line.label}</p>
	<p class="flex flex-wrap items-center gap-3">
		<strong class="text-2xl"><Money cents={data.line.amountCents} /></strong>
		<span class="text-muted">{data.line.account.name}</span>
		<BankStatus line={data.line} />
	</p>
	{#if data.line.matches.length}
		<ul>
			{#each data.line.matches as match (match.id)}
				<li>
					{#if match.purchase}
						<a href="/depenses/{match.purchase.id}">
							{match.purchase.number} - {match.purchase.contact?.name ??
								match.purchase.claimantName} - {match.purchase.label}
						</a>
					{:else if match.salesDocument}
						<a href="/ventes/{match.salesDocument.id}">
							{match.salesDocument.number} - {match.salesDocument.contact.name}
						</a>
					{:else if match.groupedWith}
						Rapprochée avec la remise du
						<a href="/banque/operations/{match.groupedWith.id}">
							{formatDate(match.groupedWith.date)} (<Money cents={match.groupedWith.amountCents} />)
						</a> : leurs paiements ne font le compte qu’ensemble et figurent sur cette remise.
					{:else if !data.line.payments.length}
						<a href="/operations">Mouvement saisi dans « Autres recettes » ou dans la caisse</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if data.line.payments.length}
		<p class="font-medium">Encaissements rapprochés de cette opération :</p>
		<ul class="list-disc pl-5">
			{#each data.line.payments as payment (payment.id)}
				<li>
					{formatDate(payment.date)} : <Money cents={payment.amountCents} />
					{receiptMethods[payment.method]}
					{#if payment.document}
						<a href="/ventes/{payment.document.id}">{payment.document.contact.name}</a>
					{/if}
					{payment.invoiceRef}
				</li>
			{/each}
		</ul>
		{#if data.line.groupedMatches.length}
			<p>
				Avec
				{#each data.line.groupedMatches as grouped, index (grouped.id)}
					{index ? ', ' : ''}la remise du
					<a href="/banque/operations/{grouped.transaction.id}">
						{formatDate(grouped.transaction.date)} (<Money
							cents={grouped.transaction.amountCents}
						/>)
					</a>
				{/each}
				: ces paiements ne font le compte qu’avec elles.
			</p>
		{/if}
		<Confirm
			label="Défaire le rapprochement"
			explanation={data.line.groupedMatches.length
				? 'Les encaissements redeviennent disponibles, et les remises rapprochées avec celle-ci aussi.'
				: 'Les encaissements redeviennent disponibles pour une autre opération.'}
			action="?/undo"
		/>
		{@render history()}
	{:else if data.line.archived}
		<p class="text-muted">
			Opération reprise de l’historique : elle ne se comptabilise pas.
			{#if data.line.cashTransfer}Identifiée comme mouvement de caisse.{/if}
		</p>
	{:else if !data.open}
		{@render history()}
		<Confirm
			label="Défaire le traitement"
			explanation={data.line.matches.some((match) => match.groupedWith)
				? 'Toutes les remises du regroupement redeviennent à rapprocher.'
				: 'Les paiements marqués par le rapprochement redeviennent « à payer » et les écritures sont contre-passées.'}
			action="?/undo"
		/>
	{/if}
</Card>

{#if data.open || data.booked}
	{#if data.choices.length}
		<Card
			title="Rapprocher avec une facture ou un mouvement déjà saisi"
			description="À faire en priorité, pour ne pas compter deux fois."
		>
			{#if data.booked}
				<p role="note">
					Cette opération a été classée sans facture. La rapprocher annule ce classement et le
					remplace par le paiement de la facture.
				</p>
			{/if}
			{#if data.suggestions.length}
				<ul class="flex flex-col gap-2">
					{#each data.suggestions as suggestion (suggestion.key)}
						<li class="border-line flex flex-wrap items-center justify-between gap-3 border-b pb-2">
							<span>
								<a href={href(suggestion.key)}>{suggestion.name}</a>
								<span class="text-muted block text-sm">
									{suggestion.paid ? 'Payée ou saisie le' : 'À régler, datée du'}
									{formatDate(suggestion.date)}{#if !suggestion.paid && suggestion.dueDate},
										échéance le {formatDate(suggestion.dueDate)}{/if}
									{#if whyProposed(suggestion).length}
										· {whyProposed(suggestion).join(', ')}
									{/if}
									{#if suggestion.difference}
										- facture de <Money cents={suggestion.amountCents} />, écart de
										<Money cents={Math.abs(suggestion.difference)} /> enregistré à part
									{/if}
								</span>
							</span>
							<Form action="?/reconcile">
								<input type="hidden" name="key" value={suggestion.key} />
								<Button aria-label="Rapprocher avec {suggestion.name}">Rapprocher</Button>
							</Form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-muted">Aucun élément du même montant.</p>
			{/if}
			{#if data.groupings.length}
				<h3 class="font-medium">Paiement groupé possible</h3>
				<ul class="flex flex-col gap-2">
					{#each data.groupings as grouping (grouping.items.map((i) => i.key).join())}
						<li class="border-line flex flex-wrap items-center justify-between gap-3 border-b pb-2">
							<span>
								{#each grouping.items as item, index (item.key)}
									{index ? ' + ' : ''}<a href={href(item.key)}>{item.name}</a>
									(<Money cents={item.amountCents} />)
								{/each}
								{#if grouping.difference}
									<span class="text-muted block text-sm">
										Écart de <Money cents={Math.abs(grouping.difference)} /> enregistré à part
									</span>
								{/if}
							</span>
							<Form action="?/reconcile">
								{#each grouping.items as item (item.key)}
									<input type="hidden" name="key" value={item.key} />
								{/each}
								<Button aria-label="Rapprocher avec ces {grouping.items.length} éléments">
									Rapprocher les {grouping.items.length}
								</Button>
							</Form>
						</li>
					{/each}
				</ul>
			{/if}
			<details open={!data.suggestions.length && !data.groupings.length}>
				<summary class="cursor-pointer font-medium">
					Choisir moi-même une ou plusieurs factures ({data.choices.length})
				</summary>
				<div class="mt-3">
					<CandidatePicker choices={data.choices} amountCents={data.line.amountCents} {href} />
				</div>
			</details>
		</Card>
	{/if}
{/if}

{#if data.open}
	<Card
		title="Classer sans facture"
		description="Pour les recettes, salaires, frais bancaires, emprunts ou virements entre vos comptes. Une écriture comptable est créée."
	>
		<Form action="?/classify">
			<div class="grid gap-3 sm:grid-cols-2">
				<TargetFields
					categories={data.categories}
					chart={data.chart}
					{incoming}
					index="1"
					preferred={data.usual}
				/>
			</div>
			<details>
				<summary class="cursor-pointer font-medium">
					Répartir sur plusieurs catégories (échéance d’emprunt, par exemple)
				</summary>
				<div class="mt-3 flex flex-col gap-3">
					<Field label="Montant de la catégorie 1" name="amount1" format="decimal" />
					{#each ['2', '3'] as index (index)}
						<div class="grid gap-3 sm:grid-cols-3">
							<TargetFields
								categories={data.categories}
								chart={data.chart}
								{incoming}
								suffix=" {index}"
							/>
							<Field label="Montant {index}" name="amount{index}" format="decimal" />
						</div>
					{/each}
				</div>
			</details>
			<label class="flex gap-2">
				<input type="checkbox" name="remember" bind:checked={remember} />
				Créer ensuite une règle pour les libellés semblables (vous la verrez avant de l’enregistrer)
			</label>
			{#if !mounted.current || remember}
				<Field label="Texte à reconnaître" name="pattern" value={suggestPattern(data.line.label)} />
			{/if}
			{#if page.form?.errors?.separate}
				<div class="flex flex-col gap-2 rounded-md border-2 border-amber-700 bg-amber-50 p-3">
					<p id="separate-reason">{page.form.errors.separate}</p>
					<a href="/operations/mouvement?operation={data.line.id}">
						Ouvrir « Versement ou retrait en banque »
					</a>
					<label class="flex items-center gap-2">
						<input
							type="checkbox"
							name="separate"
							aria-invalid="true"
							aria-describedby="separate-reason"
						/>
						C’est un autre mouvement
					</label>
				</div>
			{/if}
			<div><Button>Classer l’opération</Button></div>
		</Form>
	</Card>

	<Confirm
		label="Ignorer l’opération"
		explanation="Aucune écriture : à réserver à ce qui est déjà comptabilisé ailleurs."
		action="?/ignore"
	/>
{/if}

{#if data.lines.length}
	<Card
		title="Où cette opération compte dans le budget"
		description="Le poste suit la catégorie ; changez-le seulement si cette opération fait exception."
	>
		<p>
			{data.lines.find((l) => l.id === data.line.budgetLineId)?.name ??
				'Il viendra de la catégorie choisie.'}
		</p>
		<details>
			<summary class="cursor-pointer font-medium">Choisir un autre poste</summary>
			<Form action="?/budgetLine" class="flex flex-wrap items-end gap-3">
				<div class="min-w-72">
					<Field
						label="Poste"
						name="budgetLine"
						options={[
							['', 'Sans poste'],
							...data.lines.map((l): [number, string] => [l.id, l.name])
						]}
						value={data.line.budgetLineId ?? ''}
					/>
				</div>
				<div class="pb-1.5"><Button variant="secondary">Enregistrer le poste</Button></div>
			</Form>
		</details>
	</Card>
{/if}

{#if data.grantBooking}
	<Card
		title="Subvention d’investissement"
		description="La fiche qui calcule la part de cette aide à compter en produit chaque année."
	>
		{#if data.grantBooking.grantReceipt}
			<p>
				<a
					href={withOrigin(
						`/exports/subventions/${data.grantBooking.grantReceipt.grant.id}`,
						here()
					)}
				>
					{data.grantBooking.grantReceipt.grant.label}
				</a>
			</p>
		{:else}
			<p class="text-muted">Aucune fiche rattachée.</p>
			<div>
				<Button href={carry(`/banque/operations/${data.line.id}/subvention`)} variant="secondary">
					Rattacher à une subvention
				</Button>
			</div>
		{/if}
	</Card>
{/if}

{#if isEnabled('/conventions', data.disabledModules) && !data.line.ignored && data.line.account.accountCode === '512'}
	<Card
		title="Convention"
		description="Une subvention ou un partenariat explique-t-il cette opération ? Le rattachement ne change pas le traitement comptable."
	>
		{#if data.line.agreement}
			<p><a href="/conventions/{data.line.agreement.id}">{data.line.agreement.title}</a></p>
		{:else}
			<p class="text-muted">Aucune convention rattachée.</p>
		{/if}
		{#if access.write}
			<div>
				<Button href={carry(`/banque/operations/${data.line.id}/convention`)} variant="secondary">
					{data.line.agreement ? 'Changer ou détacher la convention' : 'Rattacher à une convention'}
				</Button>
			</div>
		{/if}
	</Card>
{/if}
