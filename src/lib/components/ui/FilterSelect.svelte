<script lang="ts">
	import { tick } from 'svelte';
	import SearchSelect from './SearchSelect.svelte';
	import { fullControl } from './styles';

	interface Props {
		label: string;
		name: string;
		options: [value: string | number, label: string][];
		value?: string | number | null;
	}

	let { label, name, options, value = '' }: Props = $props();

	// Longer lists get a search box, as in the forms
	const searchFrom = 10;
	const uid = $props.id();
	let current = $derived(String(value ?? ''));
	let box = $state<HTMLElement>();

	async function pick(option: string) {
		current = option;
		await tick();
		// The filter form applies a change at once, as it does for a plain list
		box?.querySelector('input[type=hidden]')?.dispatchEvent(new Event('change', { bubbles: true }));
	}
</script>

<div class="flex flex-col gap-1" bind:this={box}>
	<label for={uid} class="font-medium">{label}</label>
	{#if options.length > searchFrom}
		<SearchSelect id={uid} {name} {options} value={current} onpick={pick} />
	{:else}
		<select id={uid} {name} class={fullControl}>
			{#each options as [option, text] (option)}
				<option value={option} selected={String(option) === current}>{text}</option>
			{/each}
		</select>
	{/if}
</div>
