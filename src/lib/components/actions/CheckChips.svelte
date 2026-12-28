<script lang="ts">
	import { page } from '$app/state';
	import { checkChip } from '../ui/styles';

	interface Props {
		legend: string;
		name: string;
		options: { id: number | string; name: string }[];
		checked: (number | string)[];
		hint?: string;
	}

	let { legend, name, options, checked, hint }: Props = $props();
	// After an error, what was ticked rather than what is saved
	const ticked = $derived(
		page.form?.lists ? ((page.form.lists[name] ?? []) as string[]) : checked.map(String)
	);
	const uid = $props.id();
</script>

<fieldset aria-describedby={hint ? `${uid}-hint` : undefined}>
	<legend class="text-sm font-medium">{legend}</legend>
	<div class="mt-1.5 flex flex-wrap gap-2">
		{#each options as option (option.id)}
			<label class={checkChip}>
				<input
					type="checkbox"
					{name}
					value={option.id}
					checked={ticked.includes(String(option.id))}
				/>
				{option.name}
			</label>
		{:else}
			<p class="text-muted text-sm">Personne d’autre pour le moment.</p>
		{/each}
	</div>
	{#if hint}<p id="{uid}-hint" class="text-muted mt-1 text-sm">{hint}</p>{/if}
</fieldset>
