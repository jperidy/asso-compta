<script lang="ts">
	import { enhance } from '$app/forms';
	import { goBackTo } from '../back';
	import { origin } from '../origin';
	import { tick } from 'svelte';
	import { discardUnsaved, markSaved, track } from '../unsaved';
	import { originParam } from '#lib/domain/navigation';
	import type { Snippet } from 'svelte';

	interface Props {
		action?: string;
		upload?: boolean;
		/** Leaving the form with something typed asks first; false for one that saves nothing */
		guarded?: boolean;
		class?: string;
		children: Snippet;
	}

	let {
		action,
		upload,
		guarded = true,
		class: classes = 'flex flex-col gap-4',
		children
	}: Props = $props();
	let busy = $state(false);

	function focusAfter(card: HTMLElement | null) {
		const heading = card?.isConnected ? card.querySelector('h2') : null;
		const target = heading ?? document.getElementById('content');
		if (!target) return;
		if (heading) heading.setAttribute('tabindex', '-1');
		target.focus();
	}
</script>

<form
	method="POST"
	{action}
	enctype={upload ? 'multipart/form-data' : undefined}
	class={classes}
	aria-busy={busy}
	use:track={guarded}
	use:enhance={({ cancel, submitter, formElement }) => {
		if (busy) return cancel();
		busy = true;
		// Not disabled: the button would lose the keyboard focus
		submitter?.setAttribute('data-busy', '');
		submitter?.setAttribute('aria-disabled', 'true');
		return async ({ result, update }) => {
			try {
				// A refusal keeps what was typed, which stays unsaved
				if (result.type !== 'failure' && result.type !== 'error') markSaved(formElement);
				// Leaving the page after this task: another form of the page must not hold it back
				if (result.type === 'redirect') discardUnsaved();
				// A task ends on the page it started from, at the same scroll position
				if (result.type === 'redirect' && goBackTo(result.location)) return;
				// « Save and add another » comes back to this very page: a fresh form, not the one just filled
				if (result.type === 'redirect' && submitter?.getAttribute('name') === 'again') {
					location.assign(result.location);
					return;
				}
				const card = formElement.closest('section');
				await update({ reset: false });
				// The keyboard goes to what is to be corrected
				if (result.type === 'failure') {
					await tick();
					formElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
				}
				// What the server sent back is now the reference
				if (result.type === 'success') {
					await tick();
					markSaved(formElement);
					// The task done, its form may be gone with the focus: the keyboard goes on from its card
					if (!formElement.isConnected) focusAfter(card);
				}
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
