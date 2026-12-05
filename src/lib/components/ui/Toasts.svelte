<script lang="ts">
	import { page } from '$app/state';

	// Raw: a deep state would store a proxy, never equal to the object it came from
	let dismissed = $state.raw<unknown>(null);

	// A new result, even with the same text, is shown again
	const flash = $derived(page.data.flash as { done: string } | undefined);
	const source = $derived(page.form ?? flash);
	const error = $derived(page.form?.message as string | undefined);
	const done = $derived((page.form?.done ?? flash?.done) as string | undefined);
	const visible = $derived(dismissed !== source);
</script>

<div
	class="pointer-events-none fixed inset-x-4 top-4 z-40 flex flex-col items-end gap-2 sm:left-auto sm:w-96"
>
	{#each [{ role: 'alert', text: error, tone: 'border-red-300 bg-red-50 text-red-900' }, { role: 'status', text: done, tone: 'border-green-300 bg-green-50 text-green-900' }] as toast (toast.role)}
		<!-- The live region stays in the page so that its content gets announced -->
		<div role={toast.role} class="w-full">
			{#if toast.text && visible}
				<div
					class="pointer-events-auto flex items-start gap-3 rounded-xl border p-4 font-medium shadow-lg {toast.tone}"
				>
					<p class="grow">{toast.text}</p>
					<button
						type="button"
						class="cursor-pointer text-xl leading-none"
						aria-label="Fermer le message"
						onclick={() => (dismissed = source)}
					>
						×
					</button>
				</div>
			{/if}
		</div>
	{/each}
</div>
