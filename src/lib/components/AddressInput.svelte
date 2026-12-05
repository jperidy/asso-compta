<script lang="ts">
	import { field } from '#lib/components/ui/styles';
	import { onDestroy, tick } from 'svelte';
	import { searchAddresses, type Address } from '#lib/domain/address';
	import Field from './ui/Field.svelte';

	interface Props {
		label: string;
		name: string;
		value?: string;
		hint?: string;
		required?: boolean;
		text?: (chosen: Address) => string;
		onchoose?: (chosen: Address) => void;
		class?: string;
	}

	let {
		label,
		name,
		value = $bindable(''),
		hint,
		required,
		text = (chosen) => chosen.label,
		onchoose,
		class: classes
	}: Props = $props();

	const uid = $props.id();
	let root = $state<HTMLElement>();
	let suggestions = $state.raw<Address[]>([]);
	let active = $state(-1);
	let status = $state('');
	let timer: ReturnType<typeof setTimeout>;
	let pending: AbortController | undefined;

	function close() {
		clearTimeout(timer);
		pending?.abort();
		suggestions = [];
		active = -1;
	}

	function search(query: string) {
		close();
		status = '';
		timer = setTimeout(async () => {
			pending = new AbortController();
			try {
				suggestions = await searchAddresses(query, pending.signal);
				if (suggestions.length) {
					status = `${suggestions.length} adresse(s) proposée(s), flèches pour choisir.`;
				}
			} catch (error) {
				if ((error as Error).name !== 'AbortError') {
					status = 'Suggestions indisponibles : saisissez l’adresse à la main.';
				}
			}
		}, 250);
	}

	async function choose(chosen: Address) {
		value = text(chosen);
		onchoose?.(chosen);
		status = 'Adresse reprise.';
		close();
		await tick();
		// Lets the surrounding form notice values it did not see being typed
		root?.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function navigate(event: KeyboardEvent) {
		if (!suggestions.length) return;
		const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
		if (step) {
			event.preventDefault();
			active =
				(Math.max(active, step > 0 ? -1 : 0) + step + suggestions.length) % suggestions.length;
		} else if (event.key === 'Enter' && active >= 0) {
			event.preventDefault();
			choose(suggestions[active]!);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			close();
		}
	}

	onDestroy(close);
</script>

<div
	bind:this={root}
	class={[field, 'relative', classes]}
	oninput={(event) => search((event.target as HTMLInputElement).value)}
	onfocusout={close}
>
	<Field
		{label}
		{name}
		{required}
		bind:value
		{hint}
		role="combobox"
		autocomplete="off"
		aria-autocomplete="list"
		aria-expanded={suggestions.length > 0}
		aria-controls="{uid}-list"
		aria-activedescendant={active >= 0 ? `${uid}-${active}` : undefined}
		onkeydown={navigate}
	/>
	<ul
		id="{uid}-list"
		role="listbox"
		aria-label="Adresses proposées"
		class={[
			'border-line shadow-card absolute z-10 w-full overflow-hidden rounded-xl border bg-white',
			!suggestions.length && 'hidden'
		]}
	>
		{#each suggestions as suggestion, index (index)}
			<!-- Keyboard selection is handled by the combobox, which keeps the focus -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li
				id="{uid}-{index}"
				role="option"
				aria-selected={index === active}
				class="hover:bg-primary-soft aria-selected:bg-primary-soft cursor-pointer px-3 py-2"
				onmousedown={(event) => event.preventDefault()}
				onclick={() => choose(suggestion)}
			>
				{suggestion.label}
			</li>
		{/each}
	</ul>
	<p class="sr-only" role="status">{status}</p>
</div>
