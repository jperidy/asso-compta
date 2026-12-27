<script lang="ts">
	import { button } from './styles';
	import { useMounted } from './mounted.svelte';
	import type { Snippet } from 'svelte';
	import { origin } from '../origin';
	import { originParam } from '#lib/domain/navigation';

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
			const hidden = event.target instanceof HTMLInputElement && event.target.type === 'hidden';
			if (event.target instanceof HTMLSelectElement || hidden) send();
		};
		const type = (event: Event) => {
			// The text of a list being searched is not a filter yet
			if (!(event.target instanceof HTMLInputElement)) return;
			if (event.target.getAttribute('role') === 'combobox') return;
			clearTimeout(timer);
			timer = setTimeout(send, 300);
		};
		// A button of the form was used: what was waiting goes with it, not after it
		const sent = () => clearTimeout(timer);
		form.addEventListener('submit', sent);
		form.addEventListener('change', change);
		form.addEventListener('input', type);
		return () => {
			clearTimeout(timer);
			form.removeEventListener('submit', sent);
			form.removeEventListener('change', change);
			form.removeEventListener('input', type);
		};
	};
</script>

<form
	method="GET"
	class={[
		'flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-end',
		// Whatever draws them, the labels share one line and the controls another
		'[&>div]:grid-rows-[auto_auto] [&>div>div:last-child:empty]:hidden [&>label]:gap-1.5 [&>label>span:first-child]:text-sm'
	]}
	data-sveltekit-reset="false"
	data-sveltekit-replacestate
	{@attach auto}
>
	{#if origin()}<input type="hidden" name={originParam} value={origin()} />{/if}
	{@render children()}
	{#if !mounted.current}<button class="{button} bg-white">{submit}</button>{/if}
</form>
