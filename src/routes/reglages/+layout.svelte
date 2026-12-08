<script lang="ts">
	import SettingsNav from '#lib/components/SettingsNav.svelte';

	let { children } = $props();
</script>

<div class="flex flex-col gap-6 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
	<div class="lg:sticky lg:top-6"><SettingsNav /></div>
	<div class="flex min-w-0 flex-col gap-6">{@render children()}</div>
</div>
