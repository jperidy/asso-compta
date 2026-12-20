<script lang="ts">
	import { enhance } from '$app/forms';
	import { goBackTo } from '../back';
	import { origin } from '../origin';
	import { originParam } from '#lib/domain/navigation';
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
	use:enhance={({ cancel, submitter }) => {
		if (busy) return cancel();
		busy = true;
		// Not disabled: the button would lose the keyboard focus
		submitter?.setAttribute('data-busy', '');
		submitter?.setAttribute('aria-disabled', 'true');
		return async ({ result, update }) => {
			try {
				// A task ends on the page it started from, at the same scroll position
				if (result.type === 'redirect' && goBackTo(result.location)) return;
				await update({ reset: false });
			} finally {
				busy = false;
				submitter?.removeAttribute('data-busy');
				submitter?.removeAttribute('aria-disabled');
			}
		};
	}}
>
	{#if origin()}<input type="hidden" name={originParam} value={origin()} />{/if}
	{@render children()}
	<span class="sr-only" aria-live="polite">{busy ? 'Traitement en cours…' : ''}</span>
</form>
