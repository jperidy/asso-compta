<script lang="ts">
	import { platformApps } from '#lib/domain/apps';
	import {
		accessTemplates,
		levels,
		mergeAccess,
		parseAccess,
		rank,
		type Level
	} from '#lib/domain/permissions';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { value = '' }: { value?: string } = $props();
	const mounted = useMounted();

	const initial = parseAccess(value);
	let chosen = $state<Record<string, Level>>(
		Object.fromEntries(platformApps.map((app) => [app.id, initial[app.id] ?? 'none']))
	);
	let templates = $state<string[]>([]);

	const optionsOf = (limited?: string) =>
		(Object.entries(levels) as [Level, string][]).filter(
			([level]) => level !== 'limited' || limited
		);

	// Templates only fill the table: they need no server round trip, and the table works without them
	const apply = () => {
		const merged = mergeAccess(
			...templates.map((id) => accessTemplates.find((t) => t.id === id)!.levels)
		);
		for (const app of platformApps) {
			const level = merged[app.id] ?? 'none';
			chosen[app.id] = level === 'limited' && !app.limited ? 'read' : level;
		}
	};
</script>

{#if mounted.current}
	<fieldset class="flex flex-col gap-3">
		<legend class="font-medium">Partir d’un modèle (facultatif)</legend>
		<p class="text-muted text-sm">
			Un modèle remplit seulement le tableau ci-dessous ; cochez-en plusieurs pour les cumuler, le
			niveau le plus haut l’emporte. Seuls les accès sont enregistrés.
		</p>
		<div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
			{#each accessTemplates as template (template.id)}
				<label
					class="border-line has-checked:border-primary has-checked:bg-primary-soft flex gap-2 rounded-xl border bg-white p-3"
				>
					<input
						type="checkbox"
						value={template.id}
						bind:group={templates}
						onchange={apply}
						class="mt-1"
					/>
					<span>
						<strong class="block">{template.label}</strong>
						<span class="text-muted text-sm">{template.description}</span>
					</span>
				</label>
			{/each}
		</div>
	</fieldset>
{/if}

<fieldset class="flex flex-col gap-3">
	<legend class="font-medium">Accès par application</legend>
	<div class="overflow-x-auto">
		<table class="w-full">
			<thead>
				<tr class="text-muted text-left text-sm">
					<th class="py-2 pr-4">Application</th>
					<th class="py-2">Accès</th>
				</tr>
			</thead>
			<tbody>
				{#each platformApps as app (app.id)}
					<tr class="border-line border-t">
						<td class="py-2 pr-4">
							<label for="app-{app.id}" class="font-medium">{app.label}</label>
							{#if app.limited}
								<span class="text-muted block text-sm">Saisie limitée : {app.limited}.</span>
							{/if}
						</td>
						<td class="py-2">
							<select
								id="app-{app.id}"
								name="app-{app.id}"
								class="{fullControl} sm:max-w-56"
								bind:value={chosen[app.id]}
							>
								{#each optionsOf(app.limited) as [level, label] (level)}
									<option value={level} selected={level === chosen[app.id]}>{label}</option>
								{/each}
							</select>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="text-muted text-sm">
		« Aucun accès » masque l’application et refuse ses pages. Les pages communes (profil, aide)
		restent ouvertes à tous.
	</p>
	<p class="sr-only">
		{Object.values(chosen).filter((l) => rank[l] > 0).length} applications accessibles
	</p>
</fieldset>
