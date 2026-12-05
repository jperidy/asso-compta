<script lang="ts">
	import { fullControl } from './styles';
	import { useMounted } from './mounted.svelte';
	import { matchesSearch } from '#lib/domain/bank';
	import type { HTMLSelectAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLSelectAttributes, 'value'> {
		id: string;
		options: [value: string | number, label: string][];
		value: string;
		onpick: (value: string) => void;
	}

	let { id, options, value, onpick, name, required, ...rest }: Props = $props();

	// A plain list is served first: it works without JavaScript
	const mounted = useMounted();

	let open = $state(false);
	let query = $state<string | null>(null);
	let active = $state(0);

	const chosen = $derived(options.find(([option]) => String(option) === value)?.[1] ?? '');
	// The empty choice is shown as the placeholder
	const placeholder = $derived(options.find(([option]) => option === '')?.[1] ?? 'Choisir');
	const found = $derived(options.filter(([, label]) => !query || matchesSearch(label, query)));

	function show() {
		if (open) return;
		open = true;
		active = Math.max(
			0,
			found.findIndex(([option]) => String(option) === value)
		);
	}

	function close() {
		open = false;
		query = null;
	}

	function pick(option: string | number) {
		onpick(String(option));
		close();
	}

	function keydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!open) return show();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			active = (active + step + found.length) % (found.length || 1);
		} else if (event.key === 'Enter' && open) {
			event.preventDefault();
			const option = found[active];
			if (option) pick(option[0]);
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			close();
		}
	}

	const scroll = (node: HTMLElement, isActive: boolean) => {
		if (isActive) node.scrollIntoView({ block: 'nearest' });
	};
</script>

{#if mounted.current}
	<input type="hidden" {name} {value} />
	<div class="relative">
		<input
			{id}
			type="text"
			role="combobox"
			class={fullControl}
			autocomplete="off"
			aria-expanded={open}
			aria-controls="{id}-list"
			aria-autocomplete="list"
			aria-activedescendant={open && found.length ? `${id}-${active}` : undefined}
			aria-invalid={rest['aria-invalid']}
			aria-describedby={rest['aria-describedby']}
			{placeholder}
			value={query ?? (value === '' ? '' : chosen)}
			{@attach (input: HTMLInputElement) => {
				input.setCustomValidity(required && !value ? 'Faites un choix dans la liste.' : '');
			}}
			onfocus={(event) => event.currentTarget.select()}
			onclick={show}
			onkeydown={keydown}
			oninput={(event) => {
				query = event.currentTarget.value;
				open = true;
				active = 0;
			}}
			onblur={close}
		/>
		<ul
			id="{id}-list"
			role="listbox"
			aria-label="Choix proposés"
			hidden={!open}
			class="border-line absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-white py-1 shadow-lg"
		>
			{#each found as [option, label], index (option)}
				<!-- The keyboard is handled by the text field, which keeps the focus -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id="{id}-{index}"
					role="option"
					aria-selected={String(option) === value}
					class={['cursor-pointer px-3 py-1.5', index === active && 'bg-primary-soft']}
					{@attach (node: HTMLElement) => scroll(node, open && index === active)}
					onmousedown={(event) => event.preventDefault()}
					onclick={() => pick(option)}
				>
					{label}
				</li>
			{/each}
		</ul>
		<p class="sr-only" aria-live="polite">{open ? `${found.length} choix` : ''}</p>
		{#if open && !found.length}
			<p class="text-muted text-sm">Aucun choix ne correspond.</p>
		{/if}
	</div>
{:else}
	<select {...rest} {id} {name} {required} class={fullControl}>
		{#each options as [option, label] (option)}
			<option value={option} selected={String(option) === value}>{label}</option>
		{/each}
	</select>
{/if}
