<script lang="ts">
	/** What is special about a day: public holiday, school holidays */
	let { holiday = '', school = '' }: { holiday?: string; school?: string } = $props();
</script>

{#if holiday}
	<span class="block text-sm font-medium text-violet-900">{holiday}, férié</span>
{/if}
{#if school}
	<span class="block text-sm text-emerald-900">{school}</span>
{/if}
