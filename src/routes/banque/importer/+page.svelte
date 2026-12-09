<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import ExampleFiles from '#lib/components/ui/ExampleFiles.svelte';
	import FileDrop from '#lib/components/ui/FileDrop.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	import { bankExample } from '#lib/domain/examples';

	let { form } = $props();
</script>

<PageHeader back={['/banque', 'Banque']} title="Importer un relevé" />

{#if form?.warnings?.length}
	<ul class="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900">
		{#each form.warnings as warning (warning)}<li>{warning}</li>{/each}
	</ul>
{/if}

<Card>
	<Form upload class="flex flex-col items-start gap-3">
		<div class="w-full">
			<FileDrop
				label="Relevé bancaire"
				name="files"
				accept=".ofx"
				hint="Format OFX, téléchargé depuis le site de la banque. Les opérations déjà importées sont ignorées."
				required
			/>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button>Importer le relevé</Button>
			<Button href="/banque" variant="secondary">Annuler</Button>
		</div>
	</Form>
	<ExampleFiles files={bankExample} />
	<p class="text-muted text-sm">
		L’import ne crée aucune écriture comptable : elles viennent ensuite, opération par opération.
	</p>
</Card>
