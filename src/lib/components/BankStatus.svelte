<script lang="ts">
	import { lineState, lineStateHelp, lineStates } from '#lib/domain/bank';
	import Badge from './ui/Badge.svelte';

	let { line }: { line: Parameters<typeof lineState>[0] } = $props();

	const tones = {
		'a-traiter': 'warning',
		rapprochee: 'good',
		classee: 'good',
		ignoree: 'neutral',
		historique: 'neutral'
	} as const;
	const state = $derived(lineState(line));
</script>

<Badge tone={tones[state]} text={lineStates[state]} title={lineStateHelp[state]} />
