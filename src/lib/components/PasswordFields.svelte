<script lang="ts">
	import Field from './ui/Field.svelte';
</script>

<Field
	label="Mot de passe"
	name="password"
	type="password"
	hint="12 caractères au moins"
	autocomplete="new-password"
	minlength={12}
	required
/>
<Field
	label="Confirmez le mot de passe"
	name="confirmation"
	type="password"
	autocomplete="new-password"
	minlength={12}
	required
/>
