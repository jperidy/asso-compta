<script lang="ts">
	import { button } from './styles';
	import { useMounted } from './mounted.svelte';
	import type { Snippet } from 'svelte';

	let { submit = 'Filtrer', children }: { submit?: string; children: Snippet } = $props();

	const mounted = useMounted();

	// Lists apply at once, typed text waits for a pause
	const auto = (form: HTMLFormElement) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const send = () => {
			clearTimeout(timer);
			form.requestSubmit();
		};
		const change = (event: Event) => {
			if (event.target instanceof HTMLSelectElement) send();
		};
		const type = (event: Event) => {
			if (!(event.target instanceof HTMLInputElement)) return;
			clearTimeout(timer);
			timer = setTimeout(send, 300);
		};
		form.addEventListener('change', change);
		form.addEventListener('input', type);
		return () => {
			clearTimeout(timer);
			form.removeEventListener('change', change);
			form.removeEventListener('input', type);
		};
	};
</script>

<form
	method="GET"
	class="flex flex-wrap items-end gap-3"
	data-sveltekit-keepfocus
	data-sveltekit-noscroll
	data-sveltekit-replacestate
	{@attach auto}
>
	{@render children()}
	{#if !mounted.current}<button class="{button} bg-white">{submit}</button>{/if}
</form>
