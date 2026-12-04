<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader title="Une erreur est survenue" />
<p>{page.status === 404 ? 'Cette page n’existe pas.' : page.error?.message}</p>
<p><a href="/">Revenir à l’accueil</a></p>
