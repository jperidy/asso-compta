<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/reglages/comptes', 'Catégories et comptes']} title="Ajouter un sous-compte" />

<Card>
	<p class="text-sm">
		Un sous-compte précise un compte existant en ajoutant des chiffres à son numéro. Par exemple,
		61551 « Entretien des moteurs » détaille le compte 6155 « Entretien sur biens mobiliers ». Les
		totaux du compte parent restent justes. Demandez à votre cabinet s’il souhaite ce niveau de
		détail.
	</p>
	<Form>
		<div class="grid items-start gap-4 sm:grid-cols-2">
			<Field
				label="Numéro"
				name="code"
				format="account"
				hint="Commence par un numéro existant"
				required
			/>
			<Field label="Libellé" name="label" placeholder="Ex. Entretien des moteurs" required />
		</div>
		<div class={actions}>
			<Button>Ajouter le compte</Button>
			<Button href="/reglages/comptes" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
