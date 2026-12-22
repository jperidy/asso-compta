<script lang="ts">
	import Icon, { type IconName } from './Icon.svelte';
	import Money from './Money.svelte';

	interface Props {
		label: string;
		cents: number;
		note: string;
		icon: IconName;
		/** Where the figure is detailed: the whole tile opens it */
		href?: string;
	}

	let { label, cents, note, icon, href }: Props = $props();
</script>

<div
	class="border-line shadow-card relative rounded-2xl border bg-white p-3 sm:p-5 {href
		? 'hover:border-primary'
		: ''}"
>
	<p class="text-muted flex items-center justify-between gap-2 text-sm font-medium">
		{#if href}<a {href} class="after:absolute after:inset-0 after:rounded-2xl">
				{label}
			</a>{:else}{label}{/if}
		<span class="bg-primary-soft text-primary hidden size-9 place-items-center rounded-xl sm:grid">
			<Icon name={icon} />
		</span>
	</p>
	<p class="mt-2 text-lg sm:text-2xl font-bold tracking-tight"><Money {cents} /></p>
	<p class="text-muted text-xs">{note}</p>
</div>
