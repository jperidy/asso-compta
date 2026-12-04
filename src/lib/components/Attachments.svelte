<script lang="ts">
	import Button from './ui/Button.svelte';
	import FileDrop from './ui/FileDrop.svelte';
	import Form from './ui/Form.svelte';
	import Icon from './ui/Icon.svelte';

	let { attachments }: { attachments: { id: number; fileName: string; mimeType: string }[] } =
		$props();
</script>

{#if attachments.length}
	<ul class="flex flex-wrap gap-3">
		{#each attachments as file (file.id)}
			<li class="border-line flex w-44 flex-col items-center gap-2 rounded-xl border p-3">
				{#if file.mimeType.startsWith('image/')}
					<img src="/pieces/{file.id}" alt="" class="h-24 object-contain" />
				{:else}
					<Icon name="file" class="text-primary size-24" />
				{/if}
				<a
					href="/pieces/{file.id}"
					target="_blank"
					rel="noopener"
					class="text-primary text-center text-sm break-all underline"
				>
					{file.fileName} (nouvelle fenêtre)
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<p class="text-muted">Aucun justificatif.</p>
{/if}
<Form action="?/attach" upload>
	{#key attachments.length}
		<FileDrop
			label="Ajouter un fichier"
			name="files"
			accept="application/pdf,image/jpeg,image/png,image/webp"
			hint="PDF ou photo, 10 Mo au plus"
			multiple
			required
		/>
	{/key}
	<div><Button variant="secondary">Ajouter</Button></div>
</Form>
