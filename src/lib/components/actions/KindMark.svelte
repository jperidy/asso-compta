<script lang="ts">
	import { kindMarks } from './marks';

	let { kind }: { kind: keyof typeof kindMarks } = $props();
</script>

<span aria-hidden="true">{kindMarks[kind].sign}</span><span class="sr-only">
	{kindMarks[kind].name} :
</span>
