<script lang="ts">
	import { kindMarks } from './marks';
</script>

<ul class="flex flex-wrap gap-2 text-sm" aria-label="Légende">
	{#each Object.entries(kindMarks).filter(([kind]) => kind !== 'EVENT') as [kind, { name, sign, colour }] (kind)}
		<li class="rounded px-2 py-0.5 {colour}"><span aria-hidden="true">{sign}</span> {name}</li>
	{/each}
</ul>
