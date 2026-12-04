<script lang="ts">
	import { salesKinds } from '#lib/domain/labels';
	import Field from '../ui/Field.svelte';

	let { year }: { year: string } = $props();
</script>

<p class="text-muted text-sm">
	Pour continuer une numérotation existante. Par exemple, si votre dernière facture de l’année porte
	le numéro 12, indiquez 13.
</p>
<div class="grid items-start gap-4 sm:grid-cols-3">
	<Field label="Document" name="kind" options={Object.entries(salesKinds)} />
	<Field label="Année" name="year" format="integer" value={year} />
	<Field label="Prochain numéro" name="next" format="integer" required />
</div>
