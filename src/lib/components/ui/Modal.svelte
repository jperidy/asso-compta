<script lang="ts">
	import type { Snippet } from 'svelte';
	import { button } from './styles';

	interface Props {
		title: string;
		open: boolean;
		children: Snippet<[close: () => void]>;
	}

	let { title, open = $bindable(), children }: Props = $props();

	let dialog = $state<HTMLDialogElement>();
	const uid = $props.id();
	const close = () => (open = false);

	$effect(() => {
		if (open && !dialog?.open) dialog?.showModal();
		if (!open && dialog?.open) dialog.close();
	});
</script>

<!-- The native dialog traps the focus, closes on Escape and hides the page from screen readers -->
<dialog
	bind:this={dialog}
	aria-labelledby="{uid}-title"
	class="border-line m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] rounded-2xl border p-0 shadow-xl backdrop:bg-slate-900/50"
	onclose={close}
	onclick={(event) => event.target === dialog && close()}
>
	<div class="flex flex-col gap-4 p-5">
		<div class="flex items-start justify-between gap-3">
			<h2 id="{uid}-title" class="text-xl font-bold">{title}</h2>
			<button type="button" class={button} onclick={close}>Fermer</button>
		</div>
		{@render children(close)}
	</div>
</dialog>
