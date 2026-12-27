<script lang="ts">
	import Icon from './ui/Icon.svelte';
	import { enterFullScreen } from './full-screen';
	import { buttonShape } from './ui/styles';

	let { href, label }: { href: string; label: string } = $props();
</script>

<!-- A browser only grants the full screen on a click: it is asked here, and lasts through the navigation -->
<a
	{href}
	onclick={(event) => {
		if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) void enterFullScreen();
	}}
	class="{buttonShape} border-primary bg-primary hover:bg-primary-dark my-1 shrink-0 text-white max-sm:px-3"
>
	<Icon name="wallet" />
	<span class="max-sm:sr-only">{label}</span>
	<span class="sm:hidden" aria-hidden="true">Caisse</span>
</a>
