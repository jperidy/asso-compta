<script lang="ts">
	import { carry } from '#lib/components/origin';
	import ConfirmPage from '#lib/components/ConfirmPage.svelte';

	let { data } = $props();
</script>

<ConfirmPage
	back={[carry(`/emprunts/${data.id}`), data.label]}
	title="Supprimer l’emprunt"
	subject="{data.lender}{data.label ? ` - ${data.label}` : ''}"
	consequences={[
		'L’emprunt, son tableau d’amortissement et ses déblocages sont supprimés.',
		'Les écritures déjà passées ne changent pas.',
		'La suppression est définitive : il faudrait ressaisir le tableau d’amortissement.'
	]}
	confirm="Supprimer l’emprunt"
/>
