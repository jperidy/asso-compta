import { onMount } from 'svelte';

/** False on the server and during hydration, to enhance a page that already works without JavaScript */
export function useMounted() {
	let current = $state(false);
	onMount(() => {
		current = true;
	});
	return {
		get current() {
			return current;
		}
	};
}
