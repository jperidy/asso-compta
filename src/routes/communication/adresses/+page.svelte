<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const tabs = $derived([
		[
			'all',
			'Toutes',
			data.counts.held + data.counts.suspect + data.counts.error + data.counts.unsubscribed
		],
		['held', 'À vérifier', data.counts.held],
		['suspect', 'Douteuses', data.counts.suspect],
		['error', 'En erreur', data.counts.error],
		['unsubscribed', 'Désinscrites', data.counts.unsubscribed],
		['name', 'À contrôler', data.counts.name]
	] as [string, string, number][]);
</script>

<PageHeader title="Adresses à surveiller">
	{#if access.write}
		<Form action="?/recheck" class="contents">
			<Button variant="secondary">Vérifier toutes les adresses</Button>
		</Form>
		<Button variant="secondary" href="/communication/adresses/marquer">
			Mettre une adresse de côté
		</Button>
		<Button variant="secondary" href="/communication/adresses/desinscrire">
			Enregistrer une désinscription
		</Button>
	{/if}
</PageHeader>

<nav aria-label="Filtrer les adresses" class="flex flex-wrap gap-2">
	{#each tabs as [value, label, n] (value)}
		<a
			href="?filtre={value}"
			aria-current={data.filter === value ? 'true' : undefined}
			class="inline-flex min-h-11 items-center rounded-full border px-4 py-2 font-medium {data.filter ===
			value
				? 'border-primary bg-primary text-white'
				: 'border-slate-300 bg-white text-primary-dark hover:bg-primary-soft'}"
		>
			{label} ({n})
		</a>
	{/each}
</nav>

{#if data.filter === 'name'}
	<p>
		Ces adresses reçoivent les messages, mais une lettre les sépare du nom de la personne. L’erreur
		est peut-être dans l’adresse, peut-être dans le nom : corrigez l’adresse, ou déclarez-la bonne
		pour la retirer de cette liste.
	</p>
{/if}

<Card
	description="Une adresse mise de côté ne reçoit plus rien, dans aucun message. Une désinscription appartient à l’adresse : elle vaut pour toutes les personnes qui la partagent."
>
	<DataTable
		caption="Adresses"
		columns={data.filter === 'name'
			? ['Adresse', 'Selon le nom', 'Personne', '']
			: ['Adresse', 'Situation', 'Note', '']}
		rows={data.rows}
		empty="Aucune adresse à surveiller."
	>
		{#snippet cells(a)}
			<td class="break-all">{a.email}</td>
			<td class="[&>span]:whitespace-normal">
				{#if data.filter === 'name'}<span class="break-all">{a.reason}</span>
				{:else}<Badge
						tone={a.unsubscribed ? 'neutral' : 'warning'}
						text={a.reason ?? 'Bonne'}
					/>{/if}
			</td>
			<td>
				{a.note}{#if a.by}<span class="text-muted block text-sm">par {a.by}</span>{/if}
			</td>
			<td>
				{#if access.write}
					{#if a.unsubscribed}
						<div class="flex sm:justify-end">
							<Button variant="secondary" href="/communication/adresses/{a.id}/reinscrire">
								Réinscrire
							</Button>
						</div>
					{:else if a.confirmable}
						<div class="flex gap-2 whitespace-nowrap sm:justify-end">
							<Button
								variant="secondary"
								href="/communication/adresses/{a.id}/modifier?filtre={data.filter}"
								aria-label="Modifier {a.email}"
							>
								Modifier
							</Button>
							<Form action="?/confirm" class="contents">
								<input type="hidden" name="id" value={a.id} />
								<input type="hidden" name="filtre" value={data.filter} /><Button
									variant="secondary"
								>
									Déclarer bonne
								</Button>
							</Form>
						</div>
					{/if}
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
