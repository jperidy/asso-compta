<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		class?: string;
		children: Snippet;
	}

	let { class: classes = '', children }: Props = $props();

	let box = $state<HTMLElement>();
	let tip = $state<{ x: number; y: number; text: string } | null>(null);

	function show(event: PointerEvent | FocusEvent) {
		const target = (event.target as Element).closest<HTMLElement | SVGElement>('[data-tip]');
		if (!target || !box) {
			tip = null;
			return;
		}
		const area = box.getBoundingClientRect();
		const rect = target.getBoundingClientRect();
		const spot =
			'clientX' in event
				? { x: event.clientX, y: event.clientY }
				: { x: rect.left + rect.width / 2, y: rect.top };
		tip = {
			x: Math.min(Math.max(spot.x - area.left, 70), Math.max(70, area.width - 70)),
			y: spot.y - area.top,
			text: target.dataset.tip ?? ''
		};
	}
</script>

<svelte:window
	onkeydown={(event) => event.key === 'Escape' && (tip = null)}
	onresize={() => (tip = null)}
/>

<!-- The same amounts always exist in a table: the tooltip only saves a look down -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={['relative', classes]}
	bind:this={box}
	onpointerover={show}
	onpointermove={show}
	onpointerleave={() => (tip = null)}
	onfocusin={show}
	onfocusout={() => (tip = null)}
>
	{@render children()}
	{#if tip}
		<div
			role="tooltip"
			style:--x="{tip.x}px"
			style:--y="{tip.y}px"
			class="bg-ink pointer-events-none absolute top-(--y) left-(--x) z-10 w-max max-w-64 -translate-x-1/2 -translate-y-[calc(100%+0.75rem)] rounded-lg px-3 py-2 text-sm whitespace-pre-line text-white shadow-lg print:hidden"
		>
			{tip.text}
		</div>
	{/if}
</div>
