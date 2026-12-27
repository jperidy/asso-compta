<script lang="ts">
	import { page } from '$app/state';
	import { actions } from '../ui/styles';
	import Button from '../ui/Button.svelte';

	let {
		submit,
		back,
		danger = false
	}: { submit: string; back: string; danger?: boolean } = $props();
</script>

{#if page.form?.message}
	<p role="alert" class="font-medium text-red-800">{page.form.message}</p>
{/if}
<div class={actions}>
	<Button variant={danger ? 'danger' : 'primary'}>{submit}</Button>
	<Button href={back} variant="secondary">{danger ? 'Retour' : 'Annuler'}</Button>
</div>
