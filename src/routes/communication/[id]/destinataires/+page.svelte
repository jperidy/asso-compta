<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { qualityBadge } from '#lib/domain/mail-labels';

	let { data } = $props();
	type Row = (typeof data.rows)[number];
	const chips: [string, string][] = [
		['all', 'Toutes'],
		['held', 'À vérifier'],
		['unproven', 'Non éprouvées'],
		['skipped', 'Écartées'],
		['removed', 'Retirées'],
		['added', 'Ajoutées']
	];
	const editable = $derived(access.write && data.draft);
	const mounted = useMounted();
	let selected = $state<number[]>([]);
	let holding = $state(false);
	const chosen = $derived(data.rows.filter((row) => selected.includes(row.id)));
	// Another list, or the same one after an action: nothing is ticked any more
	$effect.pre(() => {
		void data.rows;
		selected = [];
		holding = false;
	});
</script>

{#snippet who(row: Row)}
	{row.people.join(', ')}{#if row.people.length > 1}<span class="text-muted ml-1.5 text-sm">
			({row.people.length} personnes)
		</span>{/if}
{/snippet}

{#snippet situation(row: Row)}
	{@const badge = qualityBadge(row.quality, row)}
	<Badge tone={badge.tone} text={badge.label} />
	{#if row.removed}<Badge text="Retirée de ce message" />{/if}
	{#if row.blocked && !row.removed}<span class="text-muted block text-sm">
			{row.blocked}
		</span>{/if}
{/snippet}

<PageHeader
	back={[`/communication/${data.id}`, data.subject || 'Message']}
	title="Vérifier les adresses"
>
	{#if editable}
		<Button variant="secondary" href="/communication/{data.id}/ajout">Ajouter une personne</Button>
		<Form action="?/recalculate" class="contents">
			<Button variant="secondary">Recalculer le public</Button>
		</Form>
		<Form action="?/review" class="contents"><Button>J’ai vérifié les adresses</Button></Form>
	{/if}
</PageHeader>

{#if editable}
	<p>
		Parcourez la liste, puis validez avec « J’ai vérifié les adresses ». Retirer ou ajouter ici ne
		change ni les listes ni les audiences.
	</p>
{/if}

<ul class="grid grid-cols-2 gap-3 sm:grid-cols-4">
	{#each [['Recevront le message', data.counts.kept], ['Écartées', data.counts.blocked], ['Retirées à la main', data.counts.removed], ['Ajoutées à la main', data.counts.added]] as [label, n] (label)}
		<li class="border-line shadow-card rounded-2xl border bg-white p-4">
			<p class="text-muted text-sm">{label}</p>
			<p class="text-2xl font-bold">{n}</p>
		</li>
	{/each}
</ul>

<Card>
	<FilterForm>
		<Field label="Chercher" name="q" value={data.q} placeholder="Nom ou adresse" />
		<Field label="Afficher" name="filtre" options={chips} value={data.filter} />
	</FilterForm>

	<Form action="?/remove" guarded={false} class="flex flex-col gap-4">
		{#if editable && data.rows.length}
			<!-- Above the list and always in sight: the header of the site is 6.75rem high -->
			<div
				role="group"
				aria-label="Adresses cochées"
				class={[
					'border-line bg-surface top-[7.25rem] z-10 flex flex-col gap-3 rounded-lg border p-3',
					// On a phone it follows only when it has something to offer
					chosen.length ? 'sticky' : 'sm:sticky'
				]}
			>
				<div class="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2">
					{#if mounted.current}
						<label class="flex items-center gap-2 font-medium">
							<input
								type="checkbox"
								class="size-5"
								checked={selected.length === data.rows.length}
								indeterminate={selected.length > 0 && selected.length < data.rows.length}
								onchange={(event) =>
									(selected = event.currentTarget.checked ? data.rows.map((r) => r.id) : [])}
							/>
							Tout cocher
						</label>
						<p class="text-muted" aria-live="polite">
							{#if selected.length}
								{selected.length} adresse{selected.length > 1 ? 's' : ''} cochée{selected.length > 1
									? 's'
									: ''}
							{:else}
								Cochez des adresses pour les retirer ou les mettre de côté.
							{/if}
						</p>
					{/if}
					<div class="flex flex-wrap gap-2 sm:ml-auto">
						{#if !mounted.current || chosen.some((r) => !r.removed)}
							<Button variant="secondary">Retirer de ce message</Button>
						{/if}
						{#if !mounted.current || chosen.some((r) => r.removed)}
							<Button variant="secondary" formaction="?/restore">Remettre dans ce message</Button>
						{/if}
						{#if mounted.current && chosen.length}
							<Button
								type="button"
								variant="secondary"
								aria-expanded={holding}
								onclick={() => (holding = !holding)}
							>
								Mettre de côté…
							</Button>
						{/if}
					</div>
				</div>
				{#if !mounted.current || (holding && chosen.length)}
					<div class="border-line flex flex-col gap-3 border-t pt-3">
						<p class="text-muted text-sm">
							Une adresse mise de côté ne reçoit plus rien, dans aucun message, jusqu’à ce que vous
							la déclariez bonne dans l’onglet « Adresses ».
						</p>
						<div class="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
							<label class="flex flex-col gap-1.5">
								<span class="text-sm font-medium">Motif</span>
								<select name="reason" class={fullControl}>
									{#each data.reasons as reason (reason)}<option value={reason}>
											{reason}
										</option>{/each}
								</select>
							</label>
							<label class="flex flex-col gap-1.5">
								<span class="text-sm font-medium">Note (facultatif)</span>
								<input name="note" class={fullControl} />
							</label>
							<Button variant="secondary" formaction="?/hold">Mettre de côté</Button>
						</div>
					</div>
				{/if}
			</div>
		{/if}
		<div class="overflow-x-auto" role="region" aria-label="Adresses" tabindex="0">
			<table class="w-full text-left">
				<caption class="sr-only">Une ligne par adresse e-mail</caption>
				<thead>
					<tr class="border-line text-muted border-b text-xs uppercase">
						{#if editable}<th class="px-2 py-2"><span class="sr-only">Choisir</span></th>{/if}
						<th class="px-2 py-2">Adresse</th>
						<th class="px-2 py-2 max-sm:hidden">Personnes</th>
						<th class="px-2 py-2 max-sm:hidden">État</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row (row.id)}
						<tr class="border-line border-b align-middle" class:opacity-60={row.removed}>
							{#if editable}<td class="px-2 py-2">
									<input
										type="checkbox"
										name="row"
										value={row.id}
										bind:group={selected}
										aria-label="Choisir {row.email}"
										class="block size-5"
									/>
								</td>{/if}
							<td class="px-2 py-2 break-all {row.removed ? 'line-through' : ''}">
								{row.email}{#if row.origin === 'ADDED'}
									<Badge tone="info" text="Ajoutée" />{/if}
								<div class="mt-1 flex flex-col items-start gap-1 text-sm break-normal sm:hidden">
									<span>{@render who(row)}</span>
									<span>{@render situation(row)}</span>
								</div>
							</td>
							<td class="px-2 py-2 max-sm:hidden">{@render who(row)}</td>
							<td class="px-2 py-2 max-sm:hidden">{@render situation(row)}</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="text-muted px-2 py-4">Aucune adresse ne correspond.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</Form>
</Card>
