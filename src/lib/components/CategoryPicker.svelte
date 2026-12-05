<script lang="ts">
	import { button, fullControl } from '#lib/components/ui/styles';
	import { guide, search, topics, type Suggestible, type Topic } from '#lib/domain/assistant';
	import Field from './ui/Field.svelte';

	interface Props {
		categories: Suggestible[];
		value?: string | number;
	}

	let { categories, value = $bindable('') }: Props = $props();

	let query = $state('');
	let topic = $state<Topic | ''>('');
	let durable = $state(false);

	const suggestions = $derived(
		query ? search(categories, query).slice(0, 5) : topic ? guide(categories, topic, durable) : []
	);
	const selected = $derived(categories.find((category) => String(category.id) === String(value)));
</script>

<div class="flex flex-col gap-3">
	<Field
		label="Catégorie"
		name="categoryId"
		required
		options={[
			['', 'Choisir une catégorie'],
			...categories.map((c): [number, string] => [c.id, c.label])
		]}
		bind:value
	/>
	{#if selected?.explanation}
		<p class="text-muted text-sm">{selected.explanation}</p>
	{/if}

	<details class="bg-surface rounded-md p-3">
		<summary class="cursor-pointer font-medium">M’aider à choisir la catégorie</summary>
		<div class="mt-3 flex flex-col gap-3">
			<label class="flex flex-col gap-1">
				<span>Décrivez l’achat en quelques mots</span>
				<input class={fullControl} bind:value={query} placeholder="Exemple : essence du bateau" />
			</label>
			<fieldset class="flex flex-col gap-1">
				<legend>Ou répondez : de quoi s’agit-il ?</legend>
				{#each Object.entries(topics) as [key, label] (key)}
					<label class="flex gap-2">
						<input type="radio" value={key} bind:group={topic} onchange={() => (query = '')} />
						{label}
					</label>
				{/each}
			</fieldset>
			{#if topic === 'equipment'}
				<label class="flex gap-2">
					<input type="checkbox" bind:checked={durable} />
					Il servira plusieurs années
				</label>
			{/if}
			<div role="status">
				{#if suggestions.length}
					<p class="font-medium">Propositions :</p>
					<ul class="mt-1 flex flex-col gap-2">
						{#each suggestions as suggestion (suggestion.id)}
							<li>
								<button
									type="button"
									class="{button} w-full justify-start! bg-white text-left"
									aria-pressed={String(suggestion.id) === String(value)}
									onclick={() => (value = suggestion.id)}
								>
									<span>
										<strong>{suggestion.label}</strong>
										<span class="text-muted block text-sm">{suggestion.explanation}</span>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{:else if query || topic}
					<p>Aucune proposition. Choisissez au plus proche et cochez « Je ne suis pas sûr·e ».</p>
				{/if}
			</div>
		</div>
	</details>
</div>
