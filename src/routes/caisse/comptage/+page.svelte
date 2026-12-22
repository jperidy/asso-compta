<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { today } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	back={['/caisse', 'Espèces et chèques']}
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
			<Button href="/caisse" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
