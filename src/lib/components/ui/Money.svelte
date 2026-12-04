<script lang="ts">
	import { formatEuros } from '#lib/domain/money';

	let { cents }: { cents: number } = $props();
</script>

<span class="whitespace-nowrap tabular-nums">{formatEuros(cents)}</span>
