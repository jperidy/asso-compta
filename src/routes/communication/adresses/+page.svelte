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
		['unsubscribed', 'Désinscrites', data.counts.unsubscribed]
	] as [string, string, number][]);
</script>

<PageHeader title="Adresses à surveiller">
	{#if access.write}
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

<Card
	description="Une adresse mise de côté ne reçoit plus rien, dans aucun message. Une désinscription appartient à l’adresse : elle vaut pour toutes les personnes qui la partagent."
>
	<DataTable
		caption="Adresses"
		columns={['Adresse', 'Situation', 'Note', '']}
		rows={data.rows}
		empty="Aucune adresse à surveiller."
	>
		{#snippet cells(a)}
			<td class="break-all">{a.email}</td>
			<td><Badge tone={a.unsubscribed ? 'neutral' : 'warning'} text={a.reason ?? 'Bonne'} /></td>
			<td>
				{a.note}{#if a.by}<span class="text-muted block text-sm">par {a.by}</span>{/if}
			</td>
			<td>
				{#if access.write}
					{#if a.unsubscribed}
						<Button variant="secondary" href="/communication/adresses/{a.id}/reinscrire">
							Réinscrire
						</Button>
					{:else if a.confirmable}
						<Form action="?/confirm" class="contents">
							<input type="hidden" name="id" value={a.id} /><Button variant="secondary">
								Déclarer bonne
							</Button>
						</Form>
					{/if}
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
