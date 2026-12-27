<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/repertoire', 'Contacts']}
	title="Fiches en double"
	description="Un adhérent et un client ou fournisseur qui portent le même nom. Réunies, les deux fiches n’en font qu’une, avec ses cotisations et ses factures."
/>

{#if !data.sure.length && !data.doubtful.length}
	<Card><p>Aucune fiche en double.</p></Card>
{/if}

{#if data.sure.length}
	<Card
		title="Même nom et même adresse e-mail ({data.sure.length})"
		description="Rien ne se perd : ni une facture, ni une cotisation. Deux fiches réunies peuvent être séparées depuis le cadre « Facturation » de la fiche."
	>
		<Form action="?/all" guarded={false}>
			<div>
				<Button>
					{data.sure.length > 1 ? `Réunir ces ${data.sure.length} fiches` : 'Réunir cette fiche'}
				</Button>
			</div>
		</Form>
		<details>
			<summary class="text-primary-dark cursor-pointer font-medium underline">
				Voir les noms
			</summary>
			<ul class="mt-3 columns-1 gap-6 sm:columns-2">
				{#each data.sure as row (row.id)}
					<li class="break-inside-avoid py-0.5">
						{row.name} <span class="text-muted block text-sm break-all">{row.email}</span>
					</li>
				{/each}
			</ul>
		</details>
	</Card>
{/if}

{#if data.doubtful.length}
	<Card
		title="Même nom, à vérifier"
		description="L’adresse e-mail diffère ou manque : ce peut être un homonyme. Comparez avant de réunir."
	>
		<DataTable
			caption="Fiches à vérifier"
			columns={['Fiche d’adhérent', 'Client ou fournisseur', 'Action']}
			rows={data.doubtful}
		>
			{#snippet cells(row)}
				<td>
					<a href="/adherents/{row.personId}">{row.person}</a>
					<span class="text-muted block text-sm break-all">
						{row.personEmail || 'Sans adresse e-mail'}
					</span>
					<span class="text-muted block text-sm">
						{[row.born && `Né·e le ${row.born}`, row.city].filter(Boolean).join(' · ')}
					</span>
				</td>
				<td>
					<a href="/contacts/{row.contactId}">{row.contact}</a>
					<span class="text-muted block text-sm break-all">
						{row.contactEmail || 'Sans adresse e-mail'}
					</span>
				</td>
				<td>
					<Form action="?/one" class="contents" guarded={false}>
						<input type="hidden" name="personId" value={row.personId} />
						<input type="hidden" name="contactId" value={row.contactId} />
						<Button variant="secondary" aria-label="C’est la même personne : {row.person}">
							C’est la même personne
						</Button>
					</Form>
				</td>
			{/snippet}
		</DataTable>
	</Card>
{/if}
