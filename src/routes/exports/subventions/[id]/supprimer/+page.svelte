<script lang="ts">
	import { carry } from '#lib/components/origin';
	import ConfirmPage from '#lib/components/ConfirmPage.svelte';

	let { data } = $props();
</script>

<ConfirmPage
	back={[carry(`/exports/subventions/${data.id}`), data.label]}
	title="Supprimer la subvention"
	subject={data.label}
	consequences={[
		'La fiche et ses rattachements sont supprimés.',
		'Le virement, son écriture au compte 131 et le matériel ne changent pas.',
		'Si l’aide finançait le fonctionnement, reclassez aussi l’opération bancaire.'
	]}
	confirm="Supprimer la subvention"
/>
