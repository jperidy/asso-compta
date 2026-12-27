<script lang="ts">
	import { usesOf } from '#lib/domain/contact-roles';
	import { page } from '$app/state';
	import Field from './ui/Field.svelte';
	import { useMounted } from './ui/mounted.svelte';

	interface Props {
		categories: { id: number; label: string }[];
		contact?: {
			kind: string;
			active: boolean;
			attention: string;
			siret: string;
			iban: string;
			notes: string;
			defaultCategoryId: number | null;
		} | null;
	}
	let { categories, contact }: Props = $props();
	const submitted = $derived(page.form?.values as Record<string, string> | undefined);
	const stored = $derived(usesOf(contact));
	const uses = $derived(
		submitted
			? { supplier: submitted.supplier === 'on', client: submitted.client === 'on' }
			: stored
	);
	const mounted = useMounted();
	let ticked = $derived(uses);
	/** Nothing to fill for someone who is neither, unless something is already there; all of it without JavaScript */
	const detailed = $derived(
		!mounted.current ||
			ticked.supplier ||
			ticked.client ||
			Boolean(contact?.attention || contact?.siret || contact?.iban || contact?.defaultCategoryId)
	);
</script>

<fieldset class="flex flex-col gap-2">
	<legend class="mb-1.5 text-sm font-medium">Proposer ce contact dans</legend>
	<div class="grid gap-4 sm:grid-cols-2">
		{#each [{ name: 'supplier' as const, label: 'Fournisseur', note: 'Dans la liste des fournisseurs, pour saisir une dépense', on: uses.supplier }, { name: 'client' as const, label: 'Client', note: 'Dans la liste des clients, pour un devis, une facture ou la caisse', on: uses.client }] as use (use.name)}
			<label
				class="border-line has-checked:border-primary has-checked:bg-primary-soft flex cursor-pointer gap-3 rounded-xl border bg-white p-3"
			>
				<input
					type="checkbox"
					name={use.name}
					checked={use.on}
					onchange={(event) => (ticked = { ...ticked, [use.name]: event.currentTarget.checked })}
					class="mt-0.5 size-5 shrink-0"
				/>
				<span>
					<span class="block font-medium">{use.label}</span>
					<span class="text-muted block text-sm">{use.note}</span>
				</span>
			</label>
		{/each}
	</div>
</fieldset>
<div class={['grid gap-4 sm:grid-cols-2', !detailed && 'hidden']}>
	<Field label="À l’attention de" name="attention" value={contact?.attention} />
	<Field label="SIRET" name="siret" format="siret" value={contact?.siret} />
	<Field label="IBAN" name="iban" format="iban" value={contact?.iban} />
	<Field
		label="Catégorie de dépense habituelle"
		name="defaultCategoryId"
		options={[['', 'Aucune'], ...categories.map((c): [number, string] => [c.id, c.label])]}
		value={contact?.defaultCategoryId ?? ''}
	/>
</div>
