<script lang="ts">
	import FileDrop from '../ui/FileDrop.svelte';

	let { logoUrl }: { logoUrl: string } = $props();
</script>

{#if logoUrl}
	<figure class="border-line bg-surface flex flex-col items-center gap-2 rounded-xl border p-4">
		<img src={logoUrl} alt="Logo actuel de l’association" class="max-h-28 max-w-full" />
		<figcaption class="text-muted text-sm">Logo actuel</figcaption>
	</figure>
{:else}
	<p class="text-muted">Aucun logo pour le moment.</p>
{/if}
{#key logoUrl}
	<FileDrop
		label="Nouveau logo"
		name="files"
		accept="image/png,image/jpeg"
		hint="PNG ou JPEG, 1 Mo au plus"
		required
	/>
{/key}
