<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { qualityBadge } from '#lib/domain/mail-labels';

	let { data } = $props();
	const chips: [string, string][] = [
		['all', 'Toutes'],
		['held', 'À vérifier'],
		['unproven', 'Non éprouvées'],
		['skipped', 'Écartées'],
		['removed', 'Retirées'],
		['added', 'Ajoutées']
	];
	const editable = $derived(access.write && data.draft);
</script>

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Vérifier les adresses"
>
	{#if editable}<Button variant="secondary" href="/communication/{data.id}/ajout">
			Ajouter une personne
		</Button>{/if}
</PageHeader>

<ul class="grid gap-3 sm:grid-cols-4">
	{#each [['Recevront le message', data.counts.kept], ['Écartées', data.counts.blocked], ['Retirées à la main', data.counts.removed], ['Ajoutées à la main', data.counts.added]] as [label, n] (label)}
		<li class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted text-sm">{label}</p>
			<p class="text-2xl font-bold">{n}</p>
		</li>
	{/each}
</ul>

<Card>
	<form method="GET" class="flex flex-wrap items-end gap-3" data-sveltekit-replacestate>
		<Field label="Chercher" name="q" value={data.q} hint="Un nom ou une adresse." />
		<label class="flex flex-col gap-1">
			<span class="font-medium">Afficher</span>
			<select name="filtre" class="min-h-11 rounded-lg border border-slate-500/80 bg-white px-3">
				{#each chips as [value, label] (value)}<option {value} selected={data.filter === value}>
						{label}
					</option>{/each}
			</select>
		</label>
		<Button variant="secondary">Filtrer</Button>
	</form>

	<Form action="?/remove" class="flex flex-col gap-4">
		<div class="overflow-x-auto" role="region" aria-label="Adresses" tabindex="0">
			<table class="w-full text-left">
				<caption class="sr-only">Une ligne par adresse e-mail</caption>
				<thead>
					<tr class="border-line text-muted border-b text-xs uppercase">
						{#if editable}<th class="px-2 py-2"><span class="sr-only">Choisir</span></th>{/if}
						<th class="px-2 py-2">Adresse</th><th class="px-2 py-2">Personnes</th><th
							class="px-2 py-2"
						>
							État
						</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row (row.id)}
						{@const badge = qualityBadge(row.quality, row)}
						<tr class="border-line border-b align-top" class:opacity-60={row.removed}>
							{#if editable}<td class="px-2 py-2">
									<input
										type="checkbox"
										name="row"
										value={row.id}
										aria-label="Choisir {row.email}"
										class="size-5"
									/>
								</td>{/if}
							<td class="px-2 py-2 break-all {row.removed ? 'line-through' : ''}">
								{row.email}{#if row.origin === 'ADDED'}
									<Badge tone="info" text="Ajoutée" />{/if}
							</td>
							<td class="px-2 py-2">
								{row.people.join(', ')}{#if row.people.length > 1}<span class="text-muted text-sm">
										({row.people.length} personnes)
									</span>{/if}
							</td>
							<td class="px-2 py-2">
								<Badge tone={badge.tone} text={badge.label} />
								{#if row.removed}<Badge text="Retirée de ce message" />{/if}
								{#if row.blocked && !row.removed}<span class="text-muted block text-sm">
										{row.blocked}
									</span>{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="text-muted px-2 py-4">Aucune adresse ne correspond.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if editable}
			<div class="flex flex-wrap items-end gap-3">
				<Button variant="secondary">Retirer de ce message</Button>
				<Button variant="secondary" formaction="?/restore">Remettre dans ce message</Button>
			</div>
			<fieldset class="border-line flex flex-wrap items-end gap-3 rounded-lg border p-3">
				<legend class="px-1 font-medium">Mettre de côté (à vérifier)</legend>
				<label class="flex flex-col gap-1">
					<span>Motif</span>
					<select
						name="reason"
						class="min-h-11 rounded-lg border border-slate-500/80 bg-white px-3"
					>
						{#each data.reasons as reason (reason)}<option value={reason}>{reason}</option>{/each}
					</select>
				</label>
				<label class="flex flex-col gap-1">
					<span>Note</span><input
						name="note"
						class="min-h-11 rounded-lg border border-slate-500/80 bg-white px-3"
					/>
				</label>
				<Button variant="secondary" formaction="?/hold">Mettre de côté les adresses cochées</Button>
			</fieldset>
		{/if}
	</Form>
</Card>

{#if editable}
	<Card title="Quand tout est bon">
		<p>
			Retirer ou ajouter ici ne modifie jamais l’audience. Une adresse mise de côté ne reçoit plus
			rien, dans aucun message, jusqu’à ce que vous la déclariez bonne (onglet Adresses).
		</p>
		<div class="flex flex-wrap gap-2">
			<Form action="?/review" class="contents"><Button>J’ai vérifié les adresses</Button></Form>
			<Form action="?/recalculate" class="contents">
				<Button variant="secondary">Recalculer le public</Button>
			</Form>
		</div>
	</Card>
{/if}
