<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import ContactHistory from '#lib/components/ContactHistory.svelte';
	import MailingLists from '#lib/components/MailingLists.svelte';
	import { offeredIn } from '#lib/domain/contact-roles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { natureLabels, standingLabels, standingText, standingTone } from '#lib/domain/members';

	let { data } = $props();
	const p = $derived(data.person);
	const facts = $derived(
		(
			[
				['Date de naissance', p.birthDate && formatDate(p.birthDate)],
				['Adresse', [p.address, `${p.zipCode} ${p.city}`.trim()].filter(Boolean).join(', ')],
				['Pays', p.country],
				[
					'Adresse e-mail',
					p.email ||
						(data.address
							? `${data.address} (celle de ${p.payer?.firstName ?? 'celui qui paie'})`
							: '')
				],
				['Mobile', p.mobile],
				['Téléphone', p.phone],
				['N° de passeport voile', p.passportNumber],
				['Type de structure', p.organisationType],
				[
					'Origine',
					{
						OUIRESA: 'Import OuiRésa',
						STANDARD: 'Import au format standard',
						MANUAL: 'Saisie à la main'
					}[p.source]
				],
				[
					'Corrigé à la main',
					p.editedFields.split(',').filter(Boolean).length ? 'Oui : l’import ne l’écrase plus' : ''
				]
			] as [string, string][]
		).filter(([, value]) => value)
	);
	const mail = $derived(data.addressRow);
	const organisation = $derived(p.kind === 'ORGANISATION');
	/** A structure that never joined has nothing to say about memberships */
	const joins = $derived(!organisation || p.titles.length > 0 || p.orders.length > 0);
</script>

<PageHeader back={['/repertoire', 'Contacts']} title={data.name}>
	{#if access.contribute}
		<Button href="/adherents/{p.id}/modifier">Modifier la fiche</Button>
		<Button variant="secondary" href="/adherents/{p.id}/titre">
			Ajouter une cotisation ou licence
		</Button>
		{#if !organisation}
			<Button variant="secondary" href="/adherents/{p.id}/foyer">Foyer</Button>
		{/if}
	{/if}
</PageHeader>

{#if joins}
	<Card title="Situation au {formatDate(data.date)}">
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<p class="text-muted text-sm">Cotisation</p>
				<p>
					<Badge
						tone={standingTone(data.state.membership.state)}
						text={standingLabels[data.state.membership.state]}
					/>
				</p>
				{#if data.state.membership.state !== 'NONE'}<p>
						{standingText(data.state.membership)}
					</p>{/if}
			</div>
			<div>
				<p class="text-muted text-sm">Licence</p>
				<p>
					<Badge
						tone={standingTone(data.state.licence.state)}
						text={standingLabels[data.state.licence.state]}
					/>
				</p>
				{#if data.state.licence.state !== 'NONE'}<p>{standingText(data.state.licence)}</p>{/if}
			</div>
		</div>
		<ul class="list-disc pl-5">
			{#each data.titlesByYear as row (row.year)}
				<li>
					<strong>{row.year}</strong> : {row.titles.join(', ') || 'achats seulement'}
				</li>
			{:else}
				<li>Aucune cotisation, licence ni achat connus.</li>
			{/each}
		</ul>
		<div class="flex flex-wrap items-center gap-3">
			{#if p.benefactor}<Badge tone="info" text="Bienfaiteur·rice" />{/if}
			{#if access.contribute}
				<Form action="?/benefactor" class="flex items-center gap-2">
					<input type="hidden" name="on" value={p.benefactor ? '0' : '1'} />
					<Button variant="secondary">
						{p.benefactor ? 'Retirer la marque bienfaiteur·rice' : 'Marquer bienfaiteur·rice'}
					</Button>
				</Form>
			{/if}
		</div>
	</Card>
{/if}

<Card title="Coordonnées">
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		{#each facts as [term, value] (term)}
			<div>
				<dt class="text-muted text-sm">{term}</dt>
				<dd class="font-medium break-words">{value}</dd>
			</div>
		{/each}
	</dl>
	{#if p.note}<p class="whitespace-pre-line">{p.note}</p>{/if}
	{#if data.address}
		<p class="text-sm">
			Courriels :
			{#if mail?.status === 'UNSUBSCRIBED'}
				<Badge tone="warning" text="Désinscrit des communications" />
			{:else if mail?.heldAt}
				<Badge tone="warning" text="Adresse à vérifier : aucun message n’est envoyé" />
			{:else if mail?.quality === 'SUSPECT' || mail?.quality === 'INVALID'}
				<Badge tone="warning" text={mail.qualityReason || 'Adresse douteuse'} />
			{:else}
				<Badge tone="good" text="Peut recevoir les courriels" />
			{/if}
		</p>
	{/if}
	{#if p.payer}
		<p>
			Titres payés par <a href="/adherents/{p.payer.id}">{p.payer.firstName} {p.payer.lastName}</a>.
		</p>
	{/if}
	{#if p.payees.length}
		<p>
			Paie pour :
			{#each p.payees as other, i (other.id)}{i ? ', ' : ''}<a href="/adherents/{other.id}">
					{other.firstName}
					{other.lastName}
				</a>{/each}.
		</p>
	{/if}
</Card>

{#if p.household}
	<Card title="Foyer : {p.household.name}">
		<ul class="list-disc pl-5">
			{#each p.household.persons as other (other.id)}
				<li>
					{#if other.id === p.id}{other.name} (cette fiche){:else}<a href="/adherents/{other.id}">
							{other.name}
						</a>{/if}
				</li>
			{/each}
		</ul>
		<p><a href="/repertoire?foyer={p.household.id}">Voir le foyer dans la liste</a></p>
		{#if access.contribute}
			<Confirm
				label="Sortir du foyer"
				explanation="La personne garde sa fiche et ses titres."
				action="?/leave"
			/>
		{/if}
	</Card>
{/if}

{#if joins}
	<Card title="Cotisations et licences">
		{#if p.titles.length}
			<ul class="divide-line divide-y">
				{#each p.titles as title (title.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2">
						<span>
							<strong>{title.year}</strong> · {title.sourceTitle || title.sourceType}
							<Badge text={natureLabels[title.nature]} />
							{#if title.manual}<Badge text="Saisi à la main" />{/if}
							{#if title.purchasedAt}<span class="text-muted text-sm">
									· acheté le {formatDate(title.purchasedAt)}
								</span>{/if}
						</span>
						{#if title.manual && access.write}
							<Confirm
								label="Supprimer"
								context="{title.sourceTitle} {title.year}"
								explanation="Cette ligne saisie à la main sera supprimée."
								action="?/removeTitle"
							>
								<input type="hidden" name="titleId" value={title.id} />
							</Confirm>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucune cotisation ni licence.</p>
		{/if}
	</Card>

	<Card
		title="Achats connus"
		description="Tirés des commandes importées : ils disent dans quelles années la personne est cliente."
	>
		{#if p.orders.length}
			<ul class="list-disc pl-5">
				{#each p.orders as order (order.id)}
					<li>
						{formatDate(order.orderedAt)} · {order.productName}
						<span class="text-muted">({order.reference})</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucun achat connu.</p>
		{/if}
	</Card>
{/if}

{#if data.billing && p.contact}
	{@const c = p.contact}
	<Card title="Facturation">
		<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
			{#each [['Proposé dans', offeredIn(c)], ['Rôles', data.billing.roles.join(', ')], ['Nom sur les factures', c.name], ['À l’attention de', c.attention], ['SIRET', c.siret], ['IBAN', c.iban], ['Catégorie de dépense habituelle', data.billing.category]].filter(([, value]) => value) as [term, value] (term)}
				<div>
					<dt class="text-muted text-sm">{term}</dt>
					<dd class="font-medium break-words">{value}</dd>
				</div>
			{/each}
		</dl>
		{#if c.notes}<p class="whitespace-pre-line">{c.notes}</p>{/if}
		{#if data.billing.separable}
			<p><a href="/adherents/{p.id}/separer">Ce n’est pas la même personne ?</a></p>
		{/if}
	</Card>
	<ContactHistory purchases={data.billing.purchases} sales={data.billing.sales} />
{/if}
<MailingLists lists={data.lists} />
