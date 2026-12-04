<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Snippet } from 'svelte';

	interface Props {
		action?: string;
		upload?: boolean;
		class?: string;
		children: Snippet;
	}

	let { action, upload, class: classes = 'flex flex-col gap-4', children }: Props = $props();
	let busy = $state(false);
</script>

<form
	method="POST"
	{action}
	enctype={upload ? 'multipart/form-data' : undefined}
	class={classes}
	aria-busy={busy}
	use:enhance={({ cancel }) => {
		if (busy) return cancel();
		busy = true;
		return async ({ update }) => {
			await update({ reset: false });
			busy = false;
		};
	}}
>
	{@render children()}
</form>
