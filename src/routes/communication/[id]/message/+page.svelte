<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data, form } = $props();
	const shown = $derived(form?.preview ?? data);
	const input = $derived(shown.input);
</script>

<PageHeader back={[`/communication/${data.id}`, 'Message']} title="Écrire le message" />

<div class="grid gap-4 xl:grid-cols-2">
	<Card>
		<Form>
			<Field
				label="Objet"
				name="subject"
				value={input.subject}
				hint="Court et honnête : pas de majuscules ni de « GRATUIT »."
				required
			/>
			<Field
				label="Texte d’aperçu"
				name="preview"
				value={input.preview}
				hint="La ligne grise sous l’objet dans la boîte de réception."
			/>
			<Field label="Message (Markdown)" name="body" multiline value={input.body} rows={14} />
			<Field label="Signé par" name="signer" value={input.signer} />
			<p class="text-muted text-sm">
				Syntaxe : <code>## Titre</code>, <code>**gras**</code>, <code>*italique*</code>, listes avec
				<code>-</code>, <code>[texte](https://…)</code>, un bouton
				<code>[[Texte du bouton|https://…]]</code>, un encadré <code>&gt; [!info] Texte</code>. Le
				HTML n’est pas accepté.
			</p>
			<div class={actions}>
				<Button formaction="?/save">Enregistrer</Button>
				<Button variant="secondary" formaction="?/preview">Prévisualiser</Button>
				<Button variant="secondary" href="/communication/{data.id}">Annuler</Button>
			</div>
		</Form>
	</Card>
	<Card
		title="Aperçu"
		description="Tel que la personne le verra (le prénom et le lien de désinscription changent pour chacun)."
	>
		{#if shown.problems.length}
			<ul class="list-disc pl-5 text-amber-900">
				{#each shown.problems as problem (problem)}<li>{problem}</li>{/each}
			</ul>
		{/if}
		{#key shown.html}
			<!-- A new element each time: changing srcdoc in place would add a step to the history -->
			<iframe
				title="Aperçu du message"
				srcdoc={shown.html}
				sandbox=""
				class="border-line h-[36rem] w-full rounded-lg border bg-white"
			></iframe>
		{/key}
	</Card>
</div>
