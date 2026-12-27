<script lang="ts">
	import { untrack } from 'svelte';
	import { flushSync } from 'svelte';
	import { actions, button, fullControl, toolbarButton } from '#lib/components/ui/styles';
	import Icon, { type IconName } from '#lib/components/ui/Icon.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { useMounted } from '#lib/components/ui/mounted.svelte';
	import { blockAt, fill, insertButton, isSafe, read, turnInto } from '#lib/components/mail-editor';
	import { blocksToMarkdown, parseMarkdown } from '#lib/domain/mail-markdown';
	import { DARK_MEDIA, renderMessage } from '#lib/domain/mail-template';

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

	let mode = $state<'visual' | 'markdown'>('visual');
	const visual = $derived(mounted.current && mode === 'visual');
	let editor: HTMLElement | undefined;
	let textarea = $state<HTMLTextAreaElement>();
	let lastRange: Range | undefined;
	let notice = $state('');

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
	let scheme = $state<'light' | 'dark'>('light');
	const html = $derived(
		(rendered?.html ?? data.html).replace(
			DARK_MEDIA,
			scheme === 'dark' ? '@media all' : '@media not all'
		)
	);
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

	// ---- Markdown mode: the toolbar writes the signs around the selection

	function edit(
		change: (selected: string, before: string) => { text: string; select?: [number, number] }
	) {
		if (!textarea) return;
		const { selectionStart: start, selectionEnd: end } = textarea;
		const result = change(body.slice(start, end), body.slice(0, start));
		body = body.slice(0, start) + result.text + body.slice(end);
		const from = start + (result.select?.[0] ?? result.text.length);
		const to = start + (result.select?.[1] ?? result.text.length);
		queueMicrotask(() => {
			textarea!.focus();
			textarea!.setSelectionRange(from, to);
		});
	}

	const gapBefore = (before: string) =>
		before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';

	const wrap = (mark: string, sample: string) => () =>
		edit((selected) => {
			const inner = selected || sample;
			return { text: `${mark}${inner}${mark}`, select: [mark.length, mark.length + inner.length] };
		});

	const lines = (lead: string, sample: string) => () =>
		edit((selected, before) => {
			const gap = gapBefore(before);
			const inner = (selected || sample).split('\n').map((line) => `${lead}${line}`);
			const text = `${gap}${inner.join('\n')}\n\n`;
			return { text, select: [gap.length + lead.length, text.length - 2] };
		});

	const markdownLink = () =>
		edit((selected) => {
			const label = selected || 'texte du lien';
			const text = `[${label}](https://)`;
			return { text, select: [label.length + 3, label.length + 11] };
		});

	const markdownButton = () =>
		edit((selected, before) => {
			const gap = gapBefore(before);
			const label = selected || 'Texte du bouton';
			const text = `${gap}[[${label}|https://]]\n\n`;
			const url = gap.length + 2 + label.length + 1;
			return { text, select: [url, url + 8] };
		});

	const markdownTools: Record<string, () => void> = {
		Titre: lines('## ', 'Titre'),
		Gras: wrap('**', 'texte en gras'),
		Italique: wrap('*', 'texte en italique'),
		Liste: lines('- ', 'élément'),
		'Liste numérotée': lines('1. ', 'élément'),
		Lien: markdownLink,
		Bouton: markdownButton,
		Encadré: lines('> [!info] ', 'Texte de l’encadré'),
		Citation: lines('> ', 'Texte cité')
	};

	// ---- Visual mode: an editable document that is written back as Markdown

	const sync = () => {
		if (!editor) return;
		body = blocksToMarkdown(read(editor));
		flushSync();
	};

	const mount = (root: HTMLElement) => {
		editor = root;
		fill(root, parseMarkdown(untrack(() => body)));
		document.execCommand('defaultParagraphSeparator', false, 'p');
		return () => (editor = undefined);
	};

	const remember = () => {
		const selection = getSelection();
		if (editor && selection?.rangeCount && editor.contains(selection.anchorNode))
			lastRange = selection.getRangeAt(0).cloneRange();
	};

	const restore = () => {
		editor?.focus();
		if (lastRange) {
			const selection = getSelection();
			selection?.removeAllRanges();
			selection?.addRange(lastRange);
		}
	};

	const command = (name: string, value?: string) => {
		restore();
		document.execCommand(name, false, value);
		sync();
		remember();
	};

	const currentTag = () => blockAt(editor!, getSelection()?.anchorNode ?? null)?.tagName;

	type Panel =
		| { kind: 'link'; url: string; anchor?: HTMLAnchorElement; error: string }
		| { kind: 'button'; label: string; url: string; node: HTMLElement; error: string };
	let panel = $state<Panel | null>(null);

	const anchorAtCaret = () => {
		const node = getSelection()?.anchorNode;
		const element = node instanceof Element ? node : node?.parentElement;
		return element?.closest('a') ?? undefined;
	};

	function openLink() {
		restore();
		const anchor = anchorAtCaret();
		const selection = getSelection();
		if (!anchor && (!selection || selection.isCollapsed)) {
			notice = 'Sélectionnez d’abord le texte à transformer en lien.';
			return;
		}
		notice = '';
		panel = { kind: 'link', url: anchor?.getAttribute('href') ?? '', anchor, error: '' };
	}

	function openButton(node?: HTMLElement) {
		restore();
		const target = node ?? insertButton(editor!, 'Texte du bouton');
		panel = {
			kind: 'button',
			label: target.textContent?.trim() ?? '',
			url: target.getAttribute('data-href') ?? '',
			node: target,
			error: ''
		};
		if (!node) sync();
	}

	function applyPanel() {
		if (!panel) return;
		if (!isSafe(panel.url.trim())) {
			panel.error = 'L’adresse doit commencer par https:// (ou mailto: pour une adresse e-mail).';
			return;
		}
		const url = panel.url.trim();
		if (panel.kind === 'link') {
			if (panel.anchor) panel.anchor.setAttribute('href', url);
			else {
				restore();
				document.execCommand('createLink', false, url);
			}
		} else {
			if (!panel.label.trim()) {
				panel.error = 'Donnez un texte au bouton.';
				return;
			}
			panel.node.setAttribute('data-href', url);
			panel.node.querySelector('span')!.textContent = panel.label.trim();
		}
		closePanel();
		sync();
	}

	function removeFromPanel() {
		if (!panel) return;
		if (panel.kind === 'button') panel.node.remove();
		else if (panel.anchor) {
			panel.anchor.replaceWith(...panel.anchor.childNodes);
		}
		closePanel();
		if (editor && !editor.childNodes.length) fill(editor, []);
		sync();
	}

	function closePanel() {
		panel = null;
		restore();
	}

	const toggleBlock = (tag: string) => () =>
		command('formatBlock', currentTag() === tag.toUpperCase() ? '<p>' : `<${tag}>`);

	const visualTools: Record<string, () => void> = {
		Titre: toggleBlock('h2'),
		Gras: () => command('bold'),
		Italique: () => command('italic'),
		Liste: () => command('insertUnorderedList'),
		'Liste numérotée': () => command('insertOrderedList'),
		Lien: openLink,
		Bouton: () => openButton(),
		Encadré: () => {
			restore();
			if (editor) turnInto(editor, 'aside');
			sync();
			remember();
		},
		Citation: toggleBlock('blockquote')
	};

	const groups: [string, IconName][][] = [
		[
			['Gras', 'bold'],
			['Italique', 'italic']
		],
		[
			['Titre', 'heading'],
			['Citation', 'blockquote']
		],
		[
			['Liste', 'listBullets'],
			['Liste numérotée', 'listNumbers']
		],
		[
			['Lien', 'link'],
			['Bouton', 'buttonBlock'],
			['Encadré', 'callout']
		]
	];

	const run = $derived(visual ? visualTools : markdownTools);

	function onPaste(event: ClipboardEvent) {
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain') ?? '';
		if (text) document.execCommand('insertText', false, text);
	}

	function onClick(event: MouseEvent) {
		const node = (event.target as HTMLElement).closest<HTMLElement>('[data-button]');
		if (node) openButton(node);
	}

	function onKey(event: KeyboardEvent) {
		const node = (event.target as HTMLElement).closest<HTMLElement>('[data-button]');
		if (node && (event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			openButton(node);
		}
	}

	function switchTo(next: 'visual' | 'markdown') {
		if (next === mode) return;
		if (visual) sync();
		panel = null;
		notice = '';
		mode = next;
	}

	const focusFirst = (node: HTMLElement) => node.querySelector('input')?.focus();
</script>

<svelte:document onselectionchange={remember} />

<PageHeader back={[`/communication/${data.id}`, 'Message']} title="Écrire le message" />

<div class="grid gap-4 xl:grid-cols-2">
	<Card>
		<Form>
			{#if data.senders.length}
				<Field
					label="Expéditeur"
					name="senderId"
					value={data.senderId}
					options={data.senders.map((s) => [s.id, `${s.name} <${s.email}>`])}
					hint={!data.allowed
						? 'Vous n’avez pas le droit d’écrire avec cette adresse : une personne autorisée devra envoyer le message.'
						: data.senders.length > 1
							? 'L’adresse qui apparaît comme expéditeur, parmi celles que vous pouvez utiliser.'
							: 'La seule adresse que vous pouvez utiliser (Réglages, Communication).'}
				/>
			{/if}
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
			<div class="flex min-w-0 flex-col gap-1.5">
				<label for="body" id="body-label" class="text-sm font-medium">Message</label>
				<div
					class="border-slate-500/80 flex flex-col rounded-lg border bg-white focus-within:border-primary"
				>
					{#if mounted.current}
						<div
							class="flex flex-wrap items-center gap-x-1 gap-y-0.5 rounded-t-lg border-b border-slate-300 bg-slate-50 p-1"
							role="toolbar"
							aria-label="Mise en forme"
						>
							{#each groups as group, index (index)}
								{#if index}<span class="mx-1 h-6 w-px bg-slate-300" aria-hidden="true"></span>{/if}
								{#each group as [label, icon] (label)}
									<button
										type="button"
										class={toolbarButton}
										title={label}
										aria-label={label}
										onmousedown={(event) => event.preventDefault()}
										onclick={run[label]}
									>
										<Icon name={icon} />
									</button>
								{/each}
							{/each}
							<button
								type="button"
								class="text-primary-dark ml-auto min-h-10 cursor-pointer rounded-md px-3 text-sm font-medium hover:bg-slate-200"
								onclick={() => switchTo(visual ? 'markdown' : 'visual')}
							>
								{visual ? 'Passer en Markdown' : 'Passer à l’éditeur visuel'}
							</button>
						</div>
					{/if}
					<p class="px-3 pt-2 text-sm text-amber-900 empty:hidden" role="status">{notice}</p>
					{#if panel}
						<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
						<div
							class="m-2 flex flex-col gap-2 rounded-lg border border-slate-300 bg-slate-50 p-3"
							role="group"
							aria-label={panel.kind === 'link' ? 'Lien' : 'Bouton'}
							{@attach focusFirst}
							onkeydown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									applyPanel();
								} else if (event.key === 'Escape') closePanel();
							}}
						>
							{#if panel.kind === 'button'}
								<label class="flex flex-col gap-1 text-sm font-medium">
									Texte du bouton
									<input class={fullControl} bind:value={panel.label} />
								</label>
							{/if}
							<label class="flex flex-col gap-1 text-sm font-medium">
								Adresse (https://…)
								<input class={fullControl} type="url" bind:value={panel.url} />
							</label>
							{#if panel.error}<p class="text-sm font-medium text-red-800" role="alert">
									{panel.error}
								</p>{/if}
							<div class={actions}>
								<Button type="button" onclick={applyPanel}>Appliquer</Button>
								<Button type="button" variant="secondary" onclick={closePanel}>Fermer</Button>
								{#if panel.kind === 'button' || panel.anchor}
									<Button type="button" variant="danger" onclick={removeFromPanel}>
										{panel.kind === 'button' ? 'Supprimer le bouton' : 'Retirer le lien'}
									</Button>
								{/if}
							</div>
						</div>
					{/if}
					{#if visual}
						<div
							role="textbox"
							tabindex="0"
							aria-multiline="true"
							aria-labelledby="body-label"
							aria-describedby="body-hint"
							contenteditable="true"
							class="min-h-72 overflow-auto px-3 py-2 outline-offset-[-3px] [&_a]:text-primary-dark [&_a]:underline [&_aside]:mb-3 [&_aside]:border-l-4 [&_aside]:border-primary [&_aside]:bg-primary-soft [&_aside]:p-3 [&_blockquote]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-amber-500 [&_blockquote]:pl-3 [&_blockquote]:text-muted [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-primary-dark [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-bold [&_hr]:my-4 [&_li]:mb-1 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_[data-button]]:my-3 [&_[data-button]]:cursor-pointer"
							{@attach mount}
							oninput={sync}
							onpaste={onPaste}
							ondrop={(event) => event.preventDefault()}
							onclick={onClick}
							onkeydown={onKey}
						></div>
					{/if}
					<textarea
						id="body"
						name="body"
						rows="16"
						class={visual ? 'hidden' : 'min-h-72 w-full px-3 py-2 outline-offset-[-3px]'}
						bind:value={body}
						bind:this={textarea}
						aria-describedby="body-hint"></textarea>
				</div>
				<p id="body-hint" class="text-muted text-sm">
					{#if visual}
						Sélectionnez du texte puis choisissez une mise en forme. Un clic sur un bouton permet de
						changer son texte et son adresse. Le texte collé est collé sans sa mise en forme.
					{:else}
						Sélectionnez du texte puis choisissez une mise en forme, ou écrivez en Markdown :
						<code>## Titre</code>, <code>**gras**</code>, <code>*italique*</code>,
						<code>- liste</code>, <code>[texte](https://…)</code>,
						<code>[[Bouton|https://…]]</code>, <code>&gt; [!info] Encadré</code>. Le HTML n’est pas
						accepté.
					{/if}
					L’aperçu se met à jour pendant la saisie.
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
		description="Tel que la personne le verra (le prénom et le lien de désinscription changent pour chacun). Le mode sombre montre les messageries qui adaptent les couleurs : Gmail les inverse lui-même, Apple Mail et Outlook suivent le style du message."
	>
		{#if mounted.current}
			<div role="group" aria-label="Affichage de l’aperçu" class="flex gap-2">
				{#each [['light', 'Mode clair'], ['dark', 'Mode sombre']] as const as [value, label] (value)}
					<button
						type="button"
						class="{button} min-h-11 px-3 py-1 text-sm {scheme === value
							? 'border-slate-900 bg-slate-900 text-white'
							: 'bg-white'}"
						aria-pressed={scheme === value}
						onclick={() => (scheme = value)}
					>
						{label}
					</button>
				{/each}
			</div>
		{/if}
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
