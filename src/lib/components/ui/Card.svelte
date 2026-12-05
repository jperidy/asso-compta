<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
	}

	let { title, description, children }: Props = $props();
</script>

<section
	class="border-line shadow-card flex min-w-0 flex-col gap-4 rounded-2xl border bg-white p-5 sm:p-6 print:break-inside-avoid print:shadow-none"
>
	{#if title}
		<div>
			<h2>{title}</h2>
			{#if description}<p class="text-muted mt-1 text-sm">{description}</p>{/if}
		</div>
	{/if}
	{@render children()}
</section>
