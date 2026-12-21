<script lang="ts">
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { tick } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { discardUnsaved, hasUnsaved, resyncUnsaved } from './unsaved';

	let dialog = $state<HTMLDialogElement>();
	let target = $state<{ url: URL; delta?: number } | null>(null);
	const uid = $props.id();

	// Leaving the site, reloading or closing the tab is the browser's own question (see below)
	beforeNavigate((navigation) => {
		if (navigation.willUnload || navigation.type === 'leave' || !hasUnsaved()) return;
		if (!navigation.to) return;
		// Same page, other anchor: nothing is lost
		const here = navigation.from?.url;
		if (
			here &&
			navigation.to.url.pathname + navigation.to.url.search === here.pathname + here.search
		)
			return;
		navigation.cancel();
		target = {
			url: navigation.to.url,
			delta: navigation.type === 'popstate' ? navigation.delta : undefined
		};
		dialog?.showModal();
	});

	afterNavigate(async () => {
		await tick();
		resyncUnsaved();
	});

	const leave = () => {
		const next = target;
		discardUnsaved();
		dialog?.close();
		target = null;
		if (!next) return;
		if (next.delta) history.go(next.delta);
		else void goto(next.url);
	};
</script>

<svelte:window
	onbeforeunload={(event) => {
		if (hasUnsaved()) event.preventDefault();
	}}
/>

<!-- The native dialog traps the focus and closes on Escape, which means staying -->
<dialog
	bind:this={dialog}
	aria-labelledby="{uid}-title"
	class="border-line m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border p-0 shadow-xl backdrop:bg-slate-900/50"
	onclose={() => (target = null)}
>
	<div class="flex flex-col gap-4 p-5">
		<h2 id="{uid}-title" class="text-xl font-bold">Modifications non enregistrées</h2>
		<p>
			Ce que vous avez saisi sur cette page n’est pas enregistré. Si vous la quittez, c’est perdu.
		</p>
		<div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
			<Button type="button" variant="danger" onclick={leave}>Quitter sans enregistrer</Button>
			<Button type="button" autofocus onclick={() => dialog?.close()}>Rester sur la page</Button>
		</div>
	</div>
</dialog>
