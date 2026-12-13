<script lang="ts">
	import { formatDuration } from '#lib/domain/worktime';

	let { done, expected, quota }: { done: number; expected: number; quota: number } = $props();

	const scale = $derived(Math.max(quota, expected, 1));
	const share = (minutes: number) => `${(minutes / scale) * 100}%`;
</script>

<!-- The bar repeats the figures written beside it -->
<svg class="h-4 w-full [print-color-adjust:exact]" aria-hidden="true">
	<rect width="100%" height="100%" rx="4" class="fill-surface" />
	<rect
		width={share(expected)}
		height="100%"
		rx="4"
		class={expected > quota ? 'fill-red-300' : 'fill-primary-soft'}
	/>
	<rect width={share(done)} height="100%" rx="4" class="fill-primary" />
	<line x1={share(quota)} x2={share(quota)} y1="0" y2="100%" class="stroke-ink" stroke-width="2" />
</svg>
<p class="text-muted text-sm">
	Fait {formatDuration(done)}, attendu en fin d’année {formatDuration(expected)}, forfait {formatDuration(
		quota
	)}
</p>
