<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';

	interface Props {
		title: string;
		remaining: number;
		skipHref: string;
		stopHref: string;
	}

	let { title, remaining, skipHref, stopHref }: Props = $props();
</script>

<aside
	aria-label="Traitement à la suite"
	class="bg-primary-soft border-primary/20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 print:hidden"
>
	<p class="flex items-center gap-2 font-medium">
		<Icon name="check" />
		<span>
			{title} :
			<strong>{remaining === 1 ? 'dernier dossier' : `${remaining} dossiers restants`}</strong>
		</span>
	</p>
	<div class={actions}>
		{#if remaining > 1}
			<Button href={skipHref} variant="secondary">Passer à un autre</Button>
		{/if}
		<Button href={stopHref} variant="secondary">Arrêter</Button>
	</div>
</aside>
