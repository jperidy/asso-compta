<script lang="ts">
	import Button from './ui/Button.svelte';
	import Confirm from './ui/Confirm.svelte';
	import FileDrop from './ui/FileDrop.svelte';
	import Form from './ui/Form.svelte';
	import Icon from './ui/Icon.svelte';

	interface Props {
		attachments: { id: number; fileName: string; mimeType: string }[];
		empty?: string;
		hint?: string;
		accept?: string;
		readonly?: boolean;
		/** Offers to take a file away, through the `detach` action of the page */
		removable?: boolean;
	}

	let {
		attachments,
		empty = 'Aucun justificatif.',
		hint = 'PDF ou photo, 10 Mo au plus',
		accept = 'application/pdf,image/jpeg,image/png,image/webp',
		readonly,
		removable
	}: Props = $props();

	const downloads = (type: string) => type !== 'application/pdf' && !type.startsWith('image/');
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
					{file.fileName} ({downloads(file.mimeType) ? 'téléchargement' : 'nouvelle fenêtre'})
				</a>
				{#if removable && !readonly}
					<Confirm
						action="?/detach"
						label="Retirer"
						context={file.fileName}
						explanation="Le fichier ne sera plus sur cette fiche."
					>
						<input type="hidden" name="file" value={file.id} />
					</Confirm>
				{/if}
			</li>
		{/each}
	</ul>
{:else}
	<p class="text-muted">{empty}</p>
{/if}
{#if !readonly}
	<Form action="?/attach" upload>
		{#key attachments.length}
			<FileDrop label="Ajouter un fichier" name="files" {accept} {hint} multiple required />
		{/key}
		<div><Button variant="secondary">Ajouter</Button></div>
	</Form>
{/if}
