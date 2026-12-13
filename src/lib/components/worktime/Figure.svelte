<script lang="ts">
	let {
		label,
		value,
		note = '',
		alert = false
	}: { label: string; value: string; note?: string; alert?: boolean } = $props();
</script>

<div
	class={[
		'shadow-card rounded-2xl border bg-white p-3 sm:p-4',
		alert ? 'border-red-300' : 'border-line'
	]}
>
	<p class="text-muted text-sm">{label}</p>
	<p class="text-xl font-bold sm:text-2xl">{value}</p>
	{#if note}<p class={['text-sm', alert ? 'text-red-800' : 'text-muted']}>{note}</p>{/if}
</div>
