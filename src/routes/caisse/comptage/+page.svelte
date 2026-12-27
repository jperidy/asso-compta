<script lang="ts">
	import { origin } from '#lib/components/origin';
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { page } from '$app/state';
	import { today } from '#lib/domain/dates';
	import { canSee } from '#lib/domain/permissions';

	let { data } = $props();
	const from = $derived(origin());
	const back = $derived<[string, string]>(
		!from?.startsWith('/comptoir') && canSee(page.data.user?.access, '/caisse')
			? ['/caisse', 'Espèces et chèques']
			: [from ?? '/comptoir/journee', 'Caisse du jour']
	);
</script>

<PageHeader
	{back}
	title="Compter la caisse"
	description="Saisissez ce que vous avez réellement en main. Si le montant diffère du calcul, l’écart est enregistré et vous pourrez l’expliquer."
/>

<Card>
	<p>Selon les mouvements enregistrés, la caisse contient <Money cents={data.balanceCents} />.</p>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field
				label="Date du comptage"
				name="date"
				type="date"
				max={today()}
				value={today()}
				required
			/>
			<Field label="Montant compté (€)" name="counted" format="decimal" required />
		</div>
		<Field
			label="Explication de l’écart"
			name="note"
			multiline
			hint="Facultatif : vous pourrez l’ajouter plus tard"
		/>
		<div class={actions}>
			<Button>Enregistrer le comptage</Button>
			<Button href={back[0]} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
