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
	import Field from '#lib/components/ui/Field.svelte';
	import { clusterReasons, nearMissCents } from '#lib/domain/payment-matching';
	import { toDecimalString } from '#lib/domain/money';

	const nearMissEuros = `${toDecimalString(nearMissCents).replace('.', ',')} €`;
	type Joint = (typeof data.proposals.ambiguous)[number]['joint'];
</script>

{#snippet remittances(lines: { id: number; date: string; amountCents: number }[])}
	{#each lines as line, index (line.id)}
		{index ? (index === lines.length - 1 ? ' et ' : ', ') : ''}celle du
		<a href="/banque/operations/{line.id}">{formatDate(line.date)}</a>
		(<Money cents={line.amountCents} />)
	{/each}
{/snippet}

{#snippet jointNote(joint: Joint, own: number[])}
	{@const together = joint?.together.filter((line) => !own.includes(line.id)) ?? []}
	{#if joint?.rivals.length}
		<span class="block text-sm font-normal text-muted">
			Les mêmes paiements sont proposés pour {joint.rivals.length > 1
				? 'd’autres remises'
				: 'une autre remise'},
			{@render remittances(joint.rivals)} :
			{joint.rivals.length > 1
				? 'elles ne peuvent pas être justes toutes ensemble'
				: 'les deux ne peuvent pas être justes ensemble'}. Vérifiez sur les tickets du terminal ou
			les bordereaux de remise.
		</span>
	{:else if together.length}
		<span class="block text-sm font-normal text-muted">
			Lue avec {together.length > 1 ? 'd’autres remises' : 'une autre remise'}, {@render remittances(
				together
			)} : c’est la seule façon de les expliquer toutes, chaque paiement une seule fois.
		</span>
	{/if}
{/snippet}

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
		{data.proposals.byAgeCount} en ont plusieurs : le rapprochement prend alors le groupe le plus probable
		(des paiements d’un même jour, le plus près de la remise en jours ouvrés, sans priver une autre remise
		du même jour). {data.unmatchedTotal}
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
							(plusieurs groupes possibles : le plus probable)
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
		description="Opérations que le rapprochement automatique ne relie pas seul : plusieurs groupes de paiements donnent le même total (il prend alors le plus probable, des paiements du même jour et les plus proches), ou le seul groupe possible est un paiement saisi après la remise ou bien avant elle, ce qu’un total exact ne suffit pas à prouver. Les propositions sont lues ensemble, avec les grappes et les écarts près : un choix qui laisserait une autre remise sans aucun groupe n’est pas montré, et deux remises qui demandent les mêmes paiements sont signalées. Choisissez ici."
	>
		{#each data.proposals.ambiguous as item (item.line.id)}
			<Form action="?/choose">
				<input type="hidden" name="line" value={item.line.id} />
				<fieldset class="flex flex-col gap-2">
					<legend class="font-medium">
						{formatDate(item.line.date)} : {item.line.label}
						(<Money cents={item.line.amountCents} />)
						{#if item.reason !== 'several'}
							<span class="block text-sm font-normal text-muted">
								{item.reason === 'late'
									? 'Paiement saisi après la remise : vérifiez la date dans l’outil de vente.'
									: 'Paiement bien antérieur à la remise : vérifiez qu’il n’appartient pas à une autre.'}
							</span>
						{/if}
						{@render jointNote(item.joint, [item.line.id])}
					</legend>
					{#each item.options as option, index (index)}
						<label class="flex gap-2">
							<input
								type="radio"
								name="option"
								value={option.map((payment) => payment.id).join(',')}
								required
								checked={item.options.length === 1}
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

{#if data.proposals.clusters.length}
	<Card
		title="À rapprocher ensemble"
		description="Ces remises n’ont aucun paiement chacune, mais leur total est exactement celui de paiements restés seuls, et c’est la seule façon de l’obtenir (dans le délai habituel, ou à défaut avec des paiements saisis jusqu’à un mois après). Le plus souvent, une vente a été réglée en plusieurs transactions (deux cartes, deux terminaux) mais saisie en un seul paiement : mieux vaut alors corriger le paiement dans l’outil de vente et réimporter. Sinon, vérifiez sur les tickets du terminal, puis rapprochez ensemble en donnant la raison, qui reste au journal."
	>
		{#each data.proposals.clusters as cluster (cluster.lines.map((line) => line.id).join())}
			{@const scope: [string, string] = ['proposal', `cluster-${cluster.lines[0]!.id}`]}
			<Form action="?/cluster">
				<input type="hidden" name="proposal" value={scope[1]} />
				{#each cluster.lines as line (line.id)}
					<input type="hidden" name="line" value={line.id} />
				{/each}
				{#each cluster.payments as payment (payment.id)}
					<input type="hidden" name="payment" value={payment.id} />
				{/each}
				<div class="grid gap-1 sm:grid-cols-2">
					<div>
						<p class="font-medium">Remises</p>
						<ul class="list-disc pl-5">
							{#each cluster.lines as line (line.id)}
								<li>
									<a href="/banque/operations/{line.id}">{formatDate(line.date)}</a> : {line.label}
									(<Money cents={line.amountCents} />)
								</li>
							{/each}
						</ul>
					</div>
					<div>
						<p class="font-medium">Paiements</p>
						<ul class="list-disc pl-5">
							{#each cluster.payments as payment (payment.id)}
								<li>
									{formatDate(payment.date)}
									<Money cents={payment.amountCents} />
									{payment.customer}{payment.invoiceRef ? ` (${payment.invoiceRef})` : ''}
								</li>
							{/each}
						</ul>
					</div>
				</div>
				<p>
					Répartition supposée : le paiement de
					<Money
						cents={cluster.payments.find((payment) => payment.id === cluster.split.paymentId)!
							.amountCents}
					/>
					aurait été réglé en <Money cents={cluster.split.firstCents} /> sur la première remise et
					<Money cents={cluster.split.secondCents} /> sur la seconde.
				</p>
				{#if cluster.late}
					<p class="text-sm text-muted">
						Un paiement au moins est daté après les remises : vérifiez sa date dans l’outil de
						vente.
					</p>
				{/if}
				<p>
					{@render jointNote(
						cluster.joint,
						cluster.lines.map((line) => line.id)
					)}
				</p>
				<Field
					label="Raison"
					name="reason"
					required
					options={Object.entries(clusterReasons)}
					{scope}
				/>
				<Field label="Précision" name="note" hint="Obligatoire pour « Autre raison »" {scope} />
				<div><Button variant="secondary">Rapprocher ensemble</Button></div>
			</Form>
		{/each}
	</Card>
{/if}

{#if data.proposals.nearMisses.length}
	<Card
		title="À un écart près"
		description="Ces remises n’ont aucun groupe de paiements au centime près, mais un groupe saisi dans le délai habituel, ou à défaut des paiements d’un même jour saisis jusqu’à un mois après la remise, avec le nombre de transactions annoncé par la banque, s’en approche à {nearMissEuros} près. Le plus souvent, un montant a été saisi autrement dans l’outil de vente : corrigez-le alors et réimportez, la remise se rapprochera sans écart. Si la banque a vraiment reçu un autre montant, rapprochez ici : l’écart est comptabilisé à part (charge en 658 ou produit en 758) pour que le compte 512 reste égal au relevé, et la raison reste au journal."
	>
		{#each data.proposals.nearMisses as item (item.line.id)}
			<Form action="?/near">
				<input type="hidden" name="line" value={item.line.id} />
				<input type="hidden" name="proposal" value="near-{item.line.id}" />
				<fieldset class="flex flex-col gap-2">
					<legend class="font-medium">
						<a href="/banque/operations/{item.line.id}">{formatDate(item.line.date)}</a> : {item
							.line.label}
						(<Money cents={item.line.amountCents} />)
						{#if item.late}
							<span class="block text-sm font-normal text-muted">
								Paiements saisis après la remise, tous le même jour : vérifiez leur date dans
								l’outil de vente.
							</span>
						{/if}
						{#if item.commissionApart === false}
							<span class="block text-sm font-normal text-muted">
								Aucune commission n’est débitée à part pour cette remise : l’écart est peut-être la
								commission de la banque (frais bancaires, 627), pas un écart de règlement.
							</span>
						{/if}
						{@render jointNote(item.joint, [item.line.id])}
					</legend>
					{#each item.options as option, index (index)}
						<label class="flex gap-2">
							<input
								type="radio"
								name="option"
								value={option.payments.map((payment) => payment.id).join(',')}
								required
								checked={item.options.length === 1}
							/>
							<span>
								{#each option.payments as payment (payment.id)}
									{formatDate(payment.date)}
									<Money cents={payment.amountCents} />
									{payment.customer}{payment.invoiceRef ? ` (${payment.invoiceRef})` : ''}
									;
								{/each}
								<strong>
									{option.gapCents > 0 ? 'la banque a reçu' : 'il manque en banque'}
									<Money cents={Math.abs(option.gapCents)} />
								</strong>
							</span>
						</label>
					{/each}
				</fieldset>
				<Field
					label="D’où vient l’écart"
					name="note"
					scope={['proposal', `near-${item.line.id}`]}
					required
					hint="Par exemple : ticket du terminal à 924,00 €, vente saisie à 924,50 €"
				/>
				<div><Button variant="secondary">Rapprocher avec l’écart</Button></div>
			</Form>
		{/each}
	</Card>
{/if}

{#if data.vouchers.length}
	<Card
		title="Chèques-vacances encore comptés en banque"
		description="Ils ont été comptés au 512 à leur saisie, avant que l’ANCV les rembourse. Cochez ceux qu’elle n’a pas encore remboursés : ils passent en attente (compte 5118) à la date de leur paiement, et rejoignent la banque quand son virement est rapproché. Laissez ceux qu’un virement déjà comptabilisé a remboursés."
	>
		<Form action="?/hold">
			<DataTable
				caption="Chèques-vacances non rapprochés d’un virement de l’ANCV"
				columns={['Paiement', 'Montant', 'Client']}
				rows={data.vouchers}
			>
				{#snippet cells(row)}
					<td>
						<label class="flex items-start gap-3">
							<input type="checkbox" name="voucher" value={row.id} />
							<span>{formatDate(row.date)}{row.invoiceRef ? ` (${row.invoiceRef})` : ''}</span>
						</label>
					</td>
					<td class="text-right"><Money cents={row.amountCents} /></td>
					<td>{row.customer || 'Client inconnu'}</td>
				{/snippet}
			</DataTable>
			<div><Button variant="secondary">Passer les chèques-vacances cochés en attente</Button></div>
		</Form>
	</Card>
{/if}

{#if data.booked.length}
	<Card
		title="Virements déjà traités, à rapprocher"
		description="Le même virement, recette ou remboursement, existe sur le relevé et dans l’outil de vente, qui l’a déjà comptabilisé. Si la ligne du relevé a aussi été comptabilisée, le montant est compté deux fois : annuler son écriture (contre-passée, jamais effacée) laisse celle de la vente. Si elle a été ignorée, il suffit de rapprocher."
	>
		{#each data.booked as item (item.credit.id)}
			<Form action="?/replace">
				<input type="hidden" name="line" value={item.credit.id} />
				<input type="hidden" name="payment" value={item.payment.id} />
				<p>
					<a href="/banque/operations/{item.credit.id}">{formatDate(item.credit.date)}</a> : {item
						.credit.label}
					(<Money cents={item.credit.amountCents} />) ;
					{formatDate(item.payment.date)}
					<Money cents={item.payment.amountCents} />
					{item.payment.customer}{item.payment.invoiceRef ? ` (${item.payment.invoiceRef})` : ''}
				</p>
				<div>
					<Button variant="secondary">
						{item.credit.posted ? 'Annuler l’écriture du relevé et rapprocher' : 'Rapprocher'}
					</Button>
				</div>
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
