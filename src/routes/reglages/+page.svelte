<script lang="ts">
	import IdentityFields from '#lib/components/organization/IdentityFields.svelte';
	import LogoFields from '#lib/components/organization/LogoFields.svelte';
	import SettingsNav from '#lib/components/SettingsNav.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader title="Réglages" description="L’identité qui figure sur vos documents." />
<SettingsNav />

<Card title="Association">
	<Form action="?/identity">
		<IdentityFields organization={data.organization} />
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>

<Card title="Logo" description="Il apparaît en haut des devis et des factures.">
	<Form action="?/logo" upload>
		<LogoFields logoUrl={data.organization.logoUrl} />
		<div><Button variant="secondary">Enregistrer le logo</Button></div>
	</Form>
</Card>
