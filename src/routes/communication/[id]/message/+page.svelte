<script lang="ts">
	import { actions, field, fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { renderMessage } from '#lib/domain/mail-template';

	let { data } = $props();
	const mounted = useMounted();

	// svelte-ignore state_referenced_locally
	let subject = $state(data.input.subject);
	// svelte-ignore state_referenced_locally
	let preview = $state(data.input.preview);
	// svelte-ignore state_referenced_locally
	let body = $state(data.input.body);
	// svelte-ignore state_referenced_locally
	let signer = $state(data.input.signer);
	let editor = $state<HTMLTextAreaElement>();

	// svelte-ignore state_referenced_locally
	let settled = $state({ subject, preview, body, signer });
	$effect(() => {
		const next = { subject, preview, body, signer };
		const timer = setTimeout(() => (settled = next), 300);
		return () => clearTimeout(timer);
	});

	const rendered = $derived(
		mounted.current
			? renderMessage(data.brand, {
					...settled,
					greeting: 'Bonjour,',
					unsubscribeUrl: '#',
					privacyUrl: ''
				})
			: undefined
	);
	const html = $derived(rendered?.html ?? data.html);
	const problems = $derived(rendered?.problems ?? []);

	// Written into the same document each time: a new srcdoc would add a step to the browser history
	const show = (frame: HTMLIFrameElement) => {
		const write = () => {
			const doc = frame.contentDocument;
			if (!doc) return;
			const top = doc.scrollingElement?.scrollTop ?? 0;
			doc.open();
			doc.write(html);
			doc.close();
			if (doc.scrollingElement) doc.scrollingElement.scrollTop = top;
		};
		if (frame.contentDocument?.readyState === 'complete') write();
		else frame.addEventListener('load', write, { once: true });
	};

	function edit(
		change: (selected: string, before: string) => { text: string; select?: [number, number] }
	) {
		if (!editor) return;
		const { selectionStart: start, selectionEnd: end } = editor;
		const result = change(body.slice(start, end), body.slice(0, start));
		body = body.slice(0, start) + result.text + body.slice(end);
		const from = start + (result.select?.[0] ?? result.text.length);
		const to = start + (result.select?.[1] ?? result.text.length);
		queueMicrotask(() => {
			editor!.focus();
			editor!.setSelectionRange(from, to);
		});
	}

	const wrap = (mark: string, sample: string) => () =>
		edit((selected) => {
			const inner = selected || sample;
			return { text: `${mark}${inner}${mark}`, select: [mark.length, mark.length + inner.length] };
		});

	const block = (lead: string, sample: string) => () =>
		edit((selected, before) => {
			const gap = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
			const inner = selected || sample;
			const lines = inner.split('\n').map((line) => `${lead}${line}`);
			const text = `${gap}${lines.join('\n')}\n\n`;
			return { text, select: [gap.length + lead.length, text.length - 2] };
		});

	const link = () =>
		edit((selected) => {
			const label = selected || 'texte du lien';
			const url = 'https://';
			const text = `[${label}](${url})`;
			return { text, select: [label.length + 3, label.length + 3 + url.length] };
		});

	const button = () =>
		edit((selected, before) => {
			const gap = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
			const label = selected || 'Texte du bouton';
			const text = `${gap}[[${label}|https://]]\n\n`;
			const url = gap.length + 2 + label.length + 1;
			return { text, select: [url, url + 8] };
		});

	const tools: [string, string, () => void][] = [
		['Titre', 'Titre', block('## ', 'Titre')],
		['Gras', 'Gras', wrap('**', 'texte en gras')],
		['Italique', 'Italique', wrap('*', 'texte en italique')],
		['Liste', 'Liste', block('- ', 'élément')],
		['Lien', 'Lien', link],
		['Bouton', 'Bouton', button],
		['Encadré', 'Encadré', block('> [!info] ', 'Texte de l’encadré')],
		['Citation', 'Citation', block('> ', 'Texte cité')]
	];
</script>

<PageHeader back={[`/communication/${data.id}`, 'Message']} title="Écrire le message" />

<div class="grid gap-4 xl:grid-cols-2">
	<Card>
		<Form>
			<Field
				label="Objet"
				name="subject"
				bind:value={subject}
				hint="Court et honnête : pas de majuscules ni de « GRATUIT »."
				required
			/>
			<Field
				label="Texte d’aperçu"
				name="preview"
				bind:value={preview}
				hint="La ligne grise sous l’objet dans la boîte de réception."
			/>
			<div class={field}>
				<label for="body" class="text-sm font-medium">Message</label>
				{#if mounted.current}
					<div class="flex flex-wrap gap-1" role="toolbar" aria-label="Mise en forme">
						{#each tools as [label, title, run] (label)}
							<Button type="button" variant="secondary" onclick={run} {title}>{label}</Button>
						{/each}
					</div>
				{/if}
				<textarea
					id="body"
					name="body"
					rows="16"
					class={fullControl}
					bind:value={body}
					bind:this={editor}
					aria-describedby="body-hint"></textarea>
				<p id="body-hint" class="text-muted text-sm">
					Sélectionnez du texte puis choisissez une mise en forme, ou écrivez en Markdown :
					<code>## Titre</code>, <code>**gras**</code>, <code>*italique*</code>,
					<code>- liste</code>,
					<code>[texte](https://…)</code>, <code>[[Bouton|https://…]]</code>,
					<code>&gt; [!info] Encadré</code>. Le HTML n’est pas accepté. L’aperçu se met à jour
					pendant la saisie.
				</p>
			</div>
			<Field label="Signé par" name="signer" bind:value={signer} />
			<div class={actions}>
				<Button formaction="?/save">Enregistrer</Button>
				<Button variant="secondary" href="/communication/{data.id}">Annuler</Button>
			</div>
		</Form>
	</Card>
	<Card
		title="Aperçu"
		description="Tel que la personne le verra (le prénom et le lien de désinscription changent pour chacun)."
	>
		<div aria-live="polite">
			{#if problems.length}
				<ul class="list-disc pl-5 text-amber-900">
					{#each problems as problem (problem)}<li>{problem}</li>{/each}
				</ul>
			{/if}
		</div>
		<iframe
			title="Aperçu du message"
			srcdoc={data.html}
			sandbox="allow-same-origin"
			class="border-line h-[36rem] w-full rounded-lg border bg-white"
			{@attach show}
		></iframe>
	</Card>
</div>
