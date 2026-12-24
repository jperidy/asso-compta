<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import { gapAlertCents } from '#lib/domain/collection-checks';
	import { receiptMethods } from '#lib/domain/labels';

	let { data, form } = $props();
</script>

<PageHeader
	title="Encaissements et banque"
	back={['/banque', 'Banque']}
	description="Retrouve en banque ce qui a été encaissé : les remises de cartes, de chèques et de chèques-vacances et les virements sont rapprochés des paiements de l’outil de vente externe et de la vente au comptoir."
/>

<Card>
	<FilterForm>
		<FilterSelect
			label="Année affichée"
			name="annee"
			value={data.year}
			options={data.years.map((year): [string, string] => [year, year])}
		/>
	</FilterForm>
</Card>

{#if form && 'done' in form}<p role="status">{form.done}</p>{/if}

<Card title="Rapprochement automatique">
	<p>
		{data.proposals.autoCount} opérations ont un seul groupe de paiements possible, et
		{data.proposals.byAgeCount} en ont plusieurs : le rapprochement prend alors les paiements les plus
		anciens (la banque remet ce qui a été encaissé en premier). {data.unmatchedTotal}
		n’ont pas de correspondance. {data.proposals.unlinkedPayments} paiements ne sont rapprochés d’aucune
		opération.
	</p>
	{#if data.proposals.planned.length}
		<DataTable
			caption="Rapprochements proposés"
			columns={['Opération bancaire', 'Montant', 'Paiements des ventes']}
			rows={data.proposals.planned}
		>
			{#snippet cells(row)}
				<td>
					<a href="/banque/operations/{row.line.id}">{formatDate(row.line.date)}</a>
					: {row.line.label}
					{#if row.byAge}<span class="text-muted">
							(plusieurs groupes possibles : les plus anciens)
						</span>{/if}
				</td>
				<td class="text-right"><Money cents={row.line.amountCents} /></td>
				<td>
					{#each row.payments as payment (payment.id)}
						<div>
							{formatDate(payment.date)}
							<Money cents={payment.amountCents} />
							{payment.customer}{payment.invoiceRef ? ` (${payment.invoiceRef})` : ''}
						</div>
					{/each}
				</td>
			{/snippet}
		</DataTable>
	{/if}
	<Form action="?/auto">
		<div>
			<Button disabled={!data.proposals.autoCount && !data.proposals.byAgeCount}>
				Rapprocher automatiquement
			</Button>
		</div>
	</Form>
</Card>

{#if data.proposals.ambiguous.length}
	<Card
		title="À choisir"
		description="Plusieurs groupes de paiements donnent le même total. Le rapprochement automatique prend les plus anciens ; choisissez ici pour décider autrement."
	>
		{#each data.proposals.ambiguous as item (item.line.id)}
			<Form action="?/choose">
				<input type="hidden" name="line" value={item.line.id} />
				<fieldset class="flex flex-col gap-2">
					<legend class="font-medium">
						{formatDate(item.line.date)} : {item.line.label}
						(<Money cents={item.line.amountCents} />)
					</legend>
					{#each item.options as option, index (index)}
						<label class="flex gap-2">
							<input
								type="radio"
								name="option"
								value={option.map((payment) => payment.id).join(',')}
								required
							/>
							<span>
								{#each option as payment (payment.id)}
									{formatDate(payment.date)}
									<Money cents={payment.amountCents} />
									{payment.customer}{payment.invoiceRef ? ` (${payment.invoiceRef})` : ''}
									;
								{/each}
							</span>
						</label>
					{/each}
				</fieldset>
				<div><Button variant="secondary">Rapprocher</Button></div>
			</Form>
		{/each}
	</Card>
{/if}

{#if data.proposals.unmatched.length}
	<Card
		title="Sans correspondance"
		description="Remises ou virements de {data.year} dont aucun groupe de paiements ne donne le total, souvent des ventes saisies hors de l’outil. {data.unmatchedTotal} au total, toutes années."
	>
		<ul class="list-disc pl-5">
			{#each data.proposals.unmatched as line (line.id)}
				<li>
					<a href="/banque/operations/{line.id}">{formatDate(line.date)}</a> : {line.label}
					(<Money cents={line.amountCents} />)
				</li>
			{/each}
		</ul>
		<p class="text-muted">Modes concernés : {Object.values(receiptMethods).join(', ')}.</p>
	</Card>
{/if}

<h2>Contrôles</h2>

<Card
	title="Cumul de l’année par mode de paiement"
	description="Tous les modes encaissés dans l’outil de vente. Pour la carte, les chèques, les chèques-vacances et les virements, « Sans opération bancaire » est ce qu’aucune ligne du relevé n’explique encore. Les espèces se contrôlent dans Espèces et chèques ; les modes « Autre » et « Compte client » ne passent pas par la banque."
>
	<DataTable
		caption="Cumul de l’année par mode de paiement"
		columns={['Mode', 'Paiements', 'Montant', 'Sans opération bancaire']}
		rows={data.checks.totals}
		empty="Aucun paiement sur l’année."
	>
		{#snippet cells(row)}
			<td>{receiptMethods[row.method]}</td>
			<td class="text-right">{row.count}</td>
			<td class="text-right"><Money cents={row.paymentsCents} /></td>
			<td class="text-right">
				{#if row.traceable}
					<Money cents={row.missingCents} />
					<span class="text-muted">({row.missingCount})</span>
				{:else}
					<span class="text-muted">sans objet</span>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>

<Card
	title="Écart mensuel entre les ventes et la banque"
	description="Sert à repérer un oubli : pour les cartes et les chèques, ce que l’outil de vente a encaissé, ce que la banque a reçu, et l’écart cumulé depuis le début de l’année précédente. Un écart qui grandit mois après mois signale des paiements ou des remises manquants. Une remise déposée à la fin d’un mois couvre souvent des paiements du mois précédent : l’écart d’un mois seul n’est pas une anomalie, c’est le cumul qui compte."
>
	{#if data.checks.ignoredRemittances.count || data.checks.batchPayments.count}
		<p>
			Dans ce tableau figurent toutes les remises et tous les paiements de l’année, y compris
			{data.checks.ignoredRemittances.count} remises ignorées (<Money
				cents={data.checks.ignoredRemittances.cents}
			/>) et {data.checks.batchPayments.count} paiements rattachés par lot (<Money
				cents={data.checks.batchPayments.cents}
			/>).
		</p>
	{/if}
	<DataTable
		caption="Écart mensuel entre paiements et banque"
		columns={['Mois', 'Mode', 'Paiements', 'Banque', 'Écart cumulé']}
		rows={data.checks.gaps}
		empty="Aucun paiement ni remise sur la période."
	>
		{#snippet cells(row)}
			<td>{row.month}</td>
			<td>{receiptMethods[row.method]}</td>
			<td class="text-right"><Money cents={row.paymentsCents} /></td>
			<td class="text-right"><Money cents={row.bankCents} /></td>
			<td
				class={[
					'text-right',
					Math.abs(row.cumulativeCents) > gapAlertCents && 'font-bold text-red-700'
				]}
			>
				<Money cents={row.cumulativeCents} />
				{#if Math.abs(row.cumulativeCents) > gapAlertCents}(à vérifier){/if}
			</td>
		{/snippet}
	</DataTable>
</Card>

<Card
	title="Paiements absents de la banque"
	description="Cartes (10 jours), chèques (30 jours) et virements (45 jours) saisis dans l’outil de vente mais retrouvés sur aucune opération bancaire."
>
	<p>
		{data.checks.overdueCount} paiements pour <Money cents={data.checks.overdueCents} />.
	</p>
	<DataTable
		caption="Paiements absents de la banque"
		columns={['Date', 'Mode', 'Client', 'Référence', 'Montant']}
		rows={data.checks.overdue}
		empty="Aucun paiement en retard."
	>
		{#snippet cells(row)}
			<td>{formatDate(row.date)}</td>
			<td>{receiptMethods[row.method]}</td>
			<td>{row.customer}</td>
			<td>{row.reference}</td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card
	title="Factures peut-être saisies deux fois"
	description="Une vente importée de l’outil externe et une facture faite ici pour le même client, à une date et un montant voisins."
>
	<DataTable
		caption="Factures possiblement en double"
		columns={['Outil externe', 'Facture ici', 'Client', 'Montants']}
		rows={data.checks.duplicates}
		empty="Aucun doublon probable."
	>
		{#snippet cells(row)}
			<td>
				<a href="/ventes/{row.external.id}">{row.external.reference}</a> du {formatDate(
					row.external.date
				)}
			</td>
			<td>
				<a href="/ventes/{row.local.id}">{row.local.reference}</a> du {formatDate(row.local.date)}
			</td>
			<td>{row.local.contactName}</td>
			<td>
				<Money cents={row.external.totalCents} /> et <Money cents={row.local.totalCents} />
			</td>
		{/snippet}
	</DataTable>
</Card>
