<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { actions } from './ui/styles';
	import CriterionFields from './CriterionFields.svelte';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';
	import {
		criterionLabels,
		emptyCriterion,
		type Criterion,
		type CriterionKind
	} from '#lib/domain/mail-audience';
	import type { AudienceChoices } from '#lib/server/services/mail-audience';

	interface Props {
		name: string;
		/** Null: the stored rule could not be read */
		criteria: Criterion[] | null;
		choices: AudienceChoices;
		cancel: string;
	}

	let { name, criteria, choices, cancel }: Props = $props();
	const uid = $props.id();
	const kinds = Object.keys(criterionLabels) as CriterionKind[];

	// The lines belong to the form once open; the fields inside keep their own values
	let rows = $state.raw(untrack(() => (criteria ?? []).map((c, key) => ({ key, c }))));
	let nextKey = untrack(() => rows.length);
	let container: HTMLDivElement;
	let adding: HTMLDivElement;

	type Count = { addresses: number; withoutAddress: number } | { problem: string };
	let count = $state<Count | null>(null);
	let failed = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let asked = 0;

	function recount(delay = 400) {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			const form = container?.closest('form');
			if (!form) return;
			const mine = ++asked;
			try {
				const response = await fetch('/communication/audiences/compte', {
					method: 'POST',
					body: new FormData(form)
				});
				if (!response.ok) throw new Error(String(response.status));
				const result = (await response.json()) as Count;
				// An answer that arrives after a newer question is out of date
				if (mine === asked) [count, failed] = [result, false];
			} catch {
				if (mine === asked) [count, failed] = [null, true];
			}
		}, delay);
	}

	onMount(() => {
		const form = container.closest('form')!;
		const changed = () => recount();
		form.addEventListener('input', changed);
		form.addEventListener('change', changed);
		recount(0);
		return () => {
			clearTimeout(timer);
			asked++;
			form.removeEventListener('input', changed);
			form.removeEventListener('change', changed);
		};
	});

	/** Tells the form (unsaved changes, count) that its lines changed */
	const announce = () => container.dispatchEvent(new Event('change', { bubbles: true }));

	async function add(kind: CriterionKind) {
		const key = nextKey++;
		rows = [...rows, { key, c: emptyCriterion(kind) }];
		await tick();
		announce();
		container.querySelector<HTMLElement>(`[name="has_${key}"]`)?.focus();
	}

	async function remove(key: number) {
		rows = rows.filter((row) => row.key !== key);
		await tick();
		announce();
		adding.querySelector('button')?.focus();
	}
</script>

<Form>
	<Field label="Nom de l’audience" name="name" value={name} required />
	{#if !criteria}
		<p class="rounded-lg bg-amber-50 p-3 text-amber-900">
			L’ancienne règle de cette audience ne se traduit pas en critères : ajoutez-les ci-dessous.
			Sans critère, l’audience désigne tout le monde.
		</p>
	{/if}
	<p class="text-muted text-sm">
		Une personne doit remplir tous les critères ajoutés. Dans une liste de cases, une seule des
		valeurs cochées suffit.
	</p>

	<div bind:this={container} class="flex flex-col gap-4">
		{#each rows as { key, c }, index (key)}
			<fieldset class="border-line rounded-lg border p-4">
				<legend class="px-1 font-semibold">Critère {index + 1} : {criterionLabels[c.kind]}</legend>
				<input type="hidden" name="row" value={key} />
				<input type="hidden" name="kind_{key}" value={c.kind} />
				<div class="flex flex-col gap-4">
					<CriterionFields {key} criterion={c} {choices} />
					<div>
						<Button
							type="button"
							variant="secondary"
							aria-label="Retirer le critère {index + 1}"
							onclick={() => remove(key)}
						>
							Retirer
						</Button>
					</div>
				</div>
			</fieldset>
		{/each}
	</div>

	<div bind:this={adding} role="group" aria-labelledby="{uid}-add" class="flex flex-col gap-2">
		<p id="{uid}-add" class="font-medium">Ajouter un critère</p>
		<div class={actions}>
			{#each kinds as kind (kind)}
				<Button type="button" variant="secondary" onclick={() => add(kind)}>
					{criterionLabels[kind]}
				</Button>
			{/each}
		</div>
		<noscript><p>Activez JavaScript pour ajouter ou retirer des critères.</p></noscript>
	</div>

	<p role="status" class="bg-surface rounded-lg p-3">
		{#if failed}
			Le nombre d’adresses n’a pas pu être calculé.
		{:else if !count}
			Calcul du nombre d’adresses…
		{:else if 'problem' in count}
			{count.problem}
		{:else}
			<strong>{count.addresses} adresse{count.addresses > 1 ? 's' : ''}</strong>
			{rows.length ? '' : '(tout le monde, faute de critère)'}{#if count.withoutAddress}, et {count.withoutAddress}
				personne{count.withoutAddress > 1 ? 's' : ''} sans adresse e-mail{/if}
		{/if}
	</p>
	<div class={actions}>
		<Button>Enregistrer</Button>
		<Button variant="secondary" href={cancel}>Annuler</Button>
	</div>
</Form>
