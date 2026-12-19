<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';

	let { data } = $props();
</script>

<PageHeader back={['/mes-heures', 'Mes heures']} title="Rappel du soir" />

<Card
	description="Un rappel en fin de journée vous invite à saisir vos heures. Il ne part pas les jours de congé, d’absence ou sans travail prévu."
>
	<Form>
		<label class="flex items-center gap-3 font-medium">
			<input type="checkbox" name="reminder" checked={data.reminder} class="size-5" />
			Me rappeler de saisir ma journée
		</label>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/mes-heures" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
