<script lang="ts">
	import QrCode from '#lib/components/QrCode.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';

	let { data } = $props();
	const mounted = useMounted();
</script>

<div class="flex min-w-0 flex-col gap-6 print:hidden">
	<PageHeader
		back={[data.back, data.backLabel]}
		title="Étiquettes QR"
		description="À imprimer et à coller sur le matériel. Le QR code ouvre la fiche pour l’équipe, et la page de signalement pour tous les autres."
	>
		{#if mounted.current}<Button onclick={() => window.print()}>Imprimer</Button>{/if}
	</PageHeader>
	<p class="text-muted">
		Le QR code contient l’adresse de ce site ({data.labels[0]?.link.split('/m/')[0]}) : imprimez
		depuis l’adresse de production.
	</p>
</div>

{#if data.labels.length}
	<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
		{#each data.labels as label (label.id)}
			<li
				class="border-line flex break-inside-avoid flex-col items-center gap-1 rounded-xl border p-3 text-center"
			>
				<QrCode text={label.link} label="QR code de {label.name}" class="w-full max-w-40" />
				<strong class="text-lg">{label.reference}</strong>
				{#if label.name !== label.reference}<span>{label.name}</span>{/if}
				<span class="text-muted text-xs break-all" data-testid="label-link">{label.link}</span>
			</li>
		{/each}
	</ul>
{:else}
	<p>Aucun matériel à étiqueter.</p>
{/if}
