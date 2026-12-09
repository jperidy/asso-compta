<script lang="ts">
	import type { ExampleFile } from '#lib/domain/examples';

	interface Props {
		files: ExampleFile[];
	}

	let { files }: Props = $props();

	const href = (file: ExampleFile) =>
		`data:${file.type ?? 'text/plain'};charset=utf-8,${encodeURIComponent(file.content)}`;
</script>

<p class="text-sm">
	Pas sûr du format ? Téléchargez un exemple (données inventées) :
	{#each files as file, index (file.name)}
		{index ? ' · ' : ''}<a href={href(file)} download={file.name}>{file.label}</a>
	{/each}
</p>
