<script lang="ts">
	import { qrPath } from '#lib/domain/qr';

	let {
		text,
		label,
		class: className = ''
	}: { text: string; label: string; class?: string } = $props();
	const code = $derived(qrPath(text));
</script>

<svg
	viewBox="-4 -4 {code.size + 8} {code.size + 8}"
	role="img"
	aria-label={label}
	class={className}
	shape-rendering="crispEdges"
>
	<rect x="-4" y="-4" width={code.size + 8} height={code.size + 8} fill="#fff" />
	<path d={code.path} fill="#000" />
</svg>
