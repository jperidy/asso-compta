<script lang="ts">
	interface Props {
		attachments: { id: number; fileName: string; mimeType: string }[];
	}

	let { attachments }: Props = $props();
</script>

<div class="flex flex-col gap-3">
	{#each attachments as file (file.id)}
		{#if file.mimeType.startsWith('image/')}
			<img
				src="/pieces/{file.id}"
				alt="Facture : {file.fileName}"
				loading="lazy"
				class="border-line w-full rounded-lg border bg-white object-contain"
			/>
		{:else if file.mimeType === 'application/pdf'}
			<iframe
				src="/pieces/{file.id}"
				title="Facture : {file.fileName}"
				loading="lazy"
				class="border-line h-[70vh] w-full rounded-lg border bg-white"
			></iframe>
		{/if}
		<a href="/pieces/{file.id}" target="_blank" rel="noopener" class="text-sm break-all underline">
			{file.fileName} (nouvelle fenêtre)
		</a>
	{/each}
</div>
