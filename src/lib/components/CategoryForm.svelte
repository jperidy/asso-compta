<script lang="ts">
	import { actions, fullControl } from '#lib/components/ui/styles';
	import { topics } from '#lib/domain/assistant';
	import Button from './ui/Button.svelte';
	import Field from './ui/Field.svelte';
	import Form from './ui/Form.svelte';

	interface Category {
		id: number;
		label: string;
		kind: 'EXPENSE' | 'INCOME';
		accountCode: string;
		explanation: string;
		keywords: string;
		topic: string;
		onEquipment: boolean;
		active: boolean;
	}

	interface Props {
		accounts: { code: string; label: string; active: boolean }[];
		category?: Category;
	}

	let { accounts, category }: Props = $props();
	const uid = $props.id();

	// The form is seeded once from the record being edited, then owned by the user
	// svelte-ignore state_referenced_locally
	const initial = category;
	let code = $state(initial?.accountCode ?? '');
	let kind = $state<string>(initial?.kind ?? 'EXPENSE');

	const account = $derived(accounts.find((a) => a.code === code.trim()));
</script>

<Form action="?/saveCategory">
	<input type="hidden" name="category" value={category?.id ?? ''} />
	<div class="grid items-start gap-4 sm:grid-cols-2">
		<Field label="Nom" name="label" placeholder="Ex. Carburant" value={category?.label} required />
		<Field
			label="Type"
			name="kind"
			options={[
				['EXPENSE', 'Dépense'],
				['INCOME', 'Recette']
			]}
			bind:value={kind}
		/>
		<div class="flex flex-col gap-1.5 sm:col-span-2">
			<label for="{uid}-code" class="text-sm font-medium">
				Compte comptable<span class="text-muted font-normal">&nbsp;(obligatoire)</span>
			</label>
			<input
				id="{uid}-code"
				class={fullControl}
				name="accountCode"
				list="{uid}-accounts"
				autocomplete="off"
				aria-describedby="{uid}-account"
				bind:value={code}
				required
			/>
			<datalist id="{uid}-accounts">
				{#each accounts.filter((a) => a.active) as a (a.code)}
					<option value={a.code}>{a.code} - {a.label}</option>
				{/each}
			</datalist>
			<p id="{uid}-account" class="text-muted text-sm" role="status">
				{#if account}
					{account.code} : {account.label}
				{:else if code}
					Ce compte n’existe pas. Donnez-lui un libellé ci-dessous pour le créer.
				{:else}
					Tapez un numéro ou un mot, puis choisissez dans la liste.
				{/if}
			</p>
		</div>
		{#if code && !account}
			<div class="sm:col-span-2">
				<Field label="Libellé du nouveau sous-compte {code}" name="newAccountLabel" required />
			</div>
		{/if}
		<div class={['sm:col-span-2', kind !== 'EXPENSE' && 'hidden']}>
			<Field
				label="Rubrique de l’aide à la saisie"
				name="topic"
				hint="La question « De quoi s’agit-il ? » à laquelle cette catégorie répond."
				options={Object.entries(topics)}
				value={category && category.topic in topics ? category.topic : 'equipment'}
			/>
		</div>
		<Field
			label="Explication affichée à la saisie"
			name="explanation"
			value={category?.explanation}
		/>
		<Field
			label="Mots-clés de recherche"
			name="keywords"
			hint="Séparés par des virgules"
			value={category?.keywords}
		/>
	</div>
	<label class={['flex gap-2', kind !== 'EXPENSE' && 'hidden']}>
		<input type="checkbox" name="onEquipment" checked={category?.onEquipment ?? false} />
		Peut être rattachée à du matériel (carburant, entretien, réparation, fournitures…)
	</label>
	{#if category}
		<label class="flex gap-2">
			<input type="checkbox" name="active" checked={category.active} />
			Proposée à la saisie
		</label>
	{/if}
	<div class={actions}>
		<Button>{category ? 'Enregistrer la catégorie' : 'Ajouter la catégorie'}</Button>
		<Button href="/reglages/comptes" variant="secondary">Annuler</Button>
	</div>
</Form>
