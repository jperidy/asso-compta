<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { actions, fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';
	import { withOrigin } from '#lib/domain/navigation';
	import {
		childrenOf,
		columnOf,
		equipmentColumn,
		familyOf,
		inPark,
		layoutTree,
		maxAssemblyDepth,
		contentOf,
		levelNames,
		levelPlurals,
		moveLine,
		moveNode,
		movesBetween,
		needsAction,
		pathOf,
		stats,
		targetsFor,
		toTree,
		type GraphNode,
		type Tree
	} from '#lib/domain/inventory-graph';

	interface Props {
		nodes: GraphNode[];
		/** The page where nodes can be rearranged: nothing is saved before « Appliquer » */
		editable?: boolean;
		/** Whether this person may rearrange: a button then switches the graph to that mode, full screen included */
		canEdit?: boolean;
	}

	let { nodes, editable: startsEditable = false, canEdit = false }: Props = $props();
	// The page says which mode it opens in; the button then switches it
	// svelte-ignore state_referenced_locally
	let editing = $state(startsEditable);
	/** Leaving the mode drops what was not applied, after asking */
	function leaveOrEnter() {
		if (editing && moves.length) {
			const plural = moves.length > 1 ? 's' : '';
			if (!confirm(`Abandonner ${moves.length} modification${plural} non enregistrée${plural} ?`))
				return;
			rearranged = null;
		}
		editing = !editing;
	}

	const width = 192;
	const height = 52;
	const gap = 10;
	const column = 224;
	const top = 36;

	let showLeft = $state(false);
	const shown = $derived(showLeft ? nodes : inPark(nodes));
	const saved = $derived(toTree(shown));
	let rearranged = $state.raw<Tree | null>(null);
	// Moves applied: the inventory has another shape, so the saved one is shown again and the page leaves
	// the rearranging mode it was opened in. A mere reload of the same data changes nothing.
	const shape = $derived(nodes.map((node) => `${node.key}>${node.parentKey}`).join(','));
	// svelte-ignore state_referenced_locally
	let lastShape = shape;
	$effect.pre(() => {
		if (shape === lastShape) return;
		lastShape = shape;
		rearranged = null;
		editing = startsEditable;
	});
	const tree = $derived(rearranged ?? saved);
	const moves = $derived(movesBetween(saved, tree));

	let openKeys = $state.raw<Set<string> | null>(null);
	// Closed on opening: the families, to be opened one by one or all at once with the buttons above
	const open = $derived(openKeys ?? new Set(['root']));
	let onlyAction = $state(false);
	let selectedKey = $state<string | null>(null);
	const selected = $derived(selectedKey ? tree.get(selectedKey) : undefined);
	const layout = $derived(layoutTree(tree, open, onlyAction));
	// An empty column (no ensemble open, say) takes no room
	const used = $derived(
		[...new Set([...layout.positions.values()].map((place) => place.column))].sort()
	);
	const slot = (columnIndex: number) => used.indexOf(columnIndex);

	let ready = $state(false);
	let narrow = $state(false);
	let stage = $state<HTMLElement>();
	let full = $state(false);
	let canFull = $state(false);
	const toggleFull = () =>
		document.fullscreenElement ? document.exitFullscreen() : stage?.requestFullscreen();
	onMount(() => {
		canFull = document.fullscreenEnabled;
		const query = matchMedia('(max-width: 47.99rem)');
		const sync = () => (narrow = query.matches);
		sync();
		query.addEventListener('change', sync);
		ready = true;
		return () => query.removeEventListener('change', sync);
	});

	const hasKids = (key: string) => childrenOf(tree, key).length > 0;
	const level = (node: GraphNode) => columnOf(tree, node);

	const bar = [
		'border-l-slate-900',
		'border-l-indigo-700',
		'border-l-cyan-700',
		'border-l-amber-700',
		'border-l-amber-600',
		'border-l-amber-500',
		'border-l-slate-500'
	];

	/** Opens everything above the given column: 1 shows the families, 6 the equipment */
	function showDepth(depth: number) {
		openKeys = new Set(
			[...tree.values()]
				.filter((node) => hasKids(node.key) && columnOf(tree, node) < depth)
				.map((node) => node.key)
		);
	}
	/** What left the park shows where it was: the places that were empty without it open */
	function openWhatLeft() {
		if (!showLeft) return;
		const parents = nodes.filter((node) => node.state === 'DISPOSED').map((node) => node.parentKey);
		openKeys = new Set([...open, ...parents.filter((key): key is string => key !== null)]);
	}
	function toggle(key: string) {
		openKeys = new Set(open.has(key) ? [...open].filter((each) => each !== key) : [...open, key]);
	}

	function status(node: GraphNode) {
		if (node.state === 'DISPOSED') return { label: 'Sorti du parc', tone: 'bg-slate-500' };
		if (node.state === 'OUT_OF_SERVICE') return { label: 'Hors service', tone: 'bg-red-700' };
		if (node.attention === 'late') return { label: 'En retard', tone: 'bg-red-700' };
		if (node.attention === 'soon') return { label: 'À contrôler', tone: 'bg-amber-700' };
		return { label: 'En service', tone: 'bg-green-700' };
	}

	const wasMoved = (key: string) => saved.get(key)?.parentKey !== tree.get(key)?.parentKey;
	const movable = (node: GraphNode) =>
		node.kind === 'fleet' || node.kind === 'assembly' || node.kind === 'equipment';

	function move(key: string, to: string) {
		rearranged = moveNode(tree, key, to);
		openKeys = new Set([...open, to]);
		selectedKey = key;
	}
	const undo = (key: string) => (rearranged = moveNode(tree, key, saved.get(key)!.parentKey!));
	let target = $state('');

	/* Dragging: pointer events work with a mouse, a finger and a pen */
	let drag = $state<{ key: string; x: number; y: number; started: boolean } | null>(null);
	let over = $state<string | null>(null);
	let justDragged = false;
	let viewport = $state<HTMLElement>();
	const dropTargets = $derived(
		drag?.started ? new Set(targetsFor(tree, drag.key).map((node) => node.key)) : new Set<string>()
	);

	const keyAt = (x: number, y: number) =>
		document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;

	function pointerMove(event: PointerEvent) {
		if (panMove(event)) return;
		if (!drag) return;
		if (!drag.started) {
			if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
			drag.started = true;
		}
		drag.x = event.clientX;
		drag.y = event.clientY;
		const found = keyAt(event.clientX, event.clientY);
		over = found && dropTargets.has(found) ? found : null;
		const box = viewport?.getBoundingClientRect();
		if (box && event.clientY > box.bottom - 40) viewport?.scrollBy(0, 14);
		if (box && event.clientY < box.top + 40) viewport?.scrollBy(0, -14);
	}
	function pointerUp() {
		if (panEnd()) return;
		if (!drag) return;
		const done = drag;
		drag = null;
		if (!done.started) return;
		justDragged = true;
		setTimeout(() => (justDragged = false), 0);
		if (over) move(done.key, over);
		over = null;
	}
	/* Panning: grab the background (or a card, when cards do not move) and drag; the mouse only,
	   a finger already scrolls */
	let pan = $state<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(
		null
	);
	let justPanned = false;
	function panStart(event: PointerEvent) {
		if (narrow || !viewport || event.button !== 0 || event.pointerType === 'touch') return;
		const target = event.target as Element;
		if (target.closest('[data-grab], a, input, select, textarea, [aria-expanded]')) return;
		pan = {
			x: event.clientX,
			y: event.clientY,
			left: viewport.scrollLeft,
			top: viewport.scrollTop,
			moved: false
		};
	}
	function panMove(event: PointerEvent) {
		if (!pan || !viewport) return false;
		const dx = event.clientX - pan.x;
		const dy = event.clientY - pan.y;
		if (!pan.moved && Math.hypot(dx, dy) < 5) return true;
		pan.moved = true;
		viewport.scrollLeft = pan.left - dx;
		viewport.scrollTop = pan.top - dy;
		return true;
	}
	function panEnd() {
		if (!pan) return false;
		if (pan.moved) {
			justPanned = true;
			setTimeout(() => (justPanned = false), 0);
		}
		pan = null;
		return true;
	}

	/** What a person had arranged on the page, to give back when they return from adding something */
	export function capture() {
		return {
			open: [...open],
			selected: selectedKey,
			onlyAction,
			showLeft,
			left: viewport?.scrollLeft ?? 0,
			top: viewport?.scrollTop ?? 0
		};
	}
	export async function restore(state: ReturnType<typeof capture> | undefined) {
		if (!state) return;
		showLeft = state.showLeft;
		onlyAction = state.onlyAction;
		// The element chosen stays open: what was just added under it must show
		openKeys = new Set([...state.open, ...(state.selected ? [state.selected] : [])]);
		selectedKey = state.selected;
		await tick();
		viewport?.scrollTo(state.left, state.top);
	}

	function select(key: string) {
		if (justDragged || justPanned) return;
		selectedKey = selectedKey === key && narrow ? null : key;
		target = '';
	}

	/** Adding happens on its own page, which brings back here: the graph is given back as it was */
	const here = (href: string) => withOrigin(href, page.url.pathname);
	const detailLinks = (node: GraphNode) => {
		const adds = access.write && !editing;
		if (node.kind === 'root') {
			return {
				open: null,
				edit: null,
				adds: adds
					? [
							{
								href: here('/inventaire/classement/categorie/nouvelle'),
								label: 'Ajouter une famille'
							}
						]
					: []
			};
		}
		if (node.kind === 'equipment') {
			return {
				open: `/inventaire/${node.id}`,
				edit: `/inventaire/${node.id}/modifier`,
				adds: adds
					? [{ href: here(`/inventaire/${node.id}/rattacher`), label: 'Mettre dans un ensemble' }]
					: []
			};
		}
		if (node.kind === 'assembly') {
			return {
				open: `/inventaire/ensembles/${node.id}`,
				edit: here(`/inventaire/ensembles/${node.id}/modifier`),
				adds: adds
					? [
							{
								href: here(`/inventaire/nouveau?dans=${node.id}`),
								label: 'Ajouter un équipement dans cet ensemble'
							},
							{
								href: here(`/inventaire/ensembles/${node.id}/membres`),
								label: 'Ajouter des équipements existants'
							},
							...(level(node) - 2 < maxAssemblyDepth
								? [
										{
											href: here(`/inventaire/ensembles/nouveau?dans=a${node.id}`),
											label: 'Créer un sous-ensemble'
										}
									]
								: [])
						]
					: []
			};
		}
		if (node.kind === 'fleet') {
			return {
				open: `/inventaire/groupe/f${node.id}`,
				edit: here(`/inventaire/classement/flotte/${node.id}`),
				adds: adds
					? [
							{
								href: here(`/inventaire/nouveau?classement=f${node.id}`),
								label: 'Ajouter un équipement ici'
							},
							{
								href: here(`/inventaire/ensembles/nouveau?dans=f${node.id}`),
								label: 'Créer un ensemble ici'
							}
						]
					: []
			};
		}
		if (node.kind === 'category') {
			return {
				open: `/inventaire/groupe/c${node.id}`,
				edit: here(`/inventaire/classement/categorie/${node.id}`),
				adds: adds
					? [
							{
								href: here(`/inventaire/classement/flotte/nouvelle?categorie=${node.id}`),
								label: 'Ajouter un parc'
							},
							{
								href: here(`/inventaire/nouveau?classement=c${node.id}`),
								label: 'Ajouter un équipement ici'
							},
							{
								href: here(`/inventaire/ensembles/nouveau?dans=c${node.id}`),
								label: 'Créer un ensemble ici'
							}
						]
					: []
			};
		}
		return { open: '/inventaire/groupe/sans', edit: null, adds: [] };
	};

	const movedFamily = (key: string) => {
		const before = familyOf(saved, key);
		const after = familyOf(tree, key);
		return before && after && before.key !== after.key ? [before.name, after.name] : null;
	};
	const records = (key: string) => stats(tree, key).records;

	let hidden = $state<HTMLInputElement>();
	const lines = $derived(moves.map(moveLine).join('\n'));
	$effect(() => {
		void lines;
		// The unsaved-input guard listens to what a person types: tell it this value changed too
		hidden?.dispatchEvent(new Event('input', { bubbles: true }));
	});
</script>

<svelte:window
	onpointermove={pointerMove}
	onpointerup={pointerUp}
	onpointercancel={() => {
		drag = null;
		over = null;
		pan = null;
	}}
/>
<svelte:document onfullscreenchange={() => (full = document.fullscreenElement === stage)} />

{#snippet sub(node: GraphNode)}
	{#if wasMoved(node.key)}<b class="text-amber-900">déplacé</b> ·{/if}
	{#if node.kind === 'equipment'}
		{@const state = status(node)}
		<span aria-hidden="true" class="mr-1 inline-block size-2 rounded-full {state.tone}"
		></span>{state.label}{node.dueDate ? ` · ${formatDate(node.dueDate)}` : ''}
	{:else}
		{@const figures = stats(tree, node.key)}
		{@const inside = contentOf(tree, node.key)}
		{inside} équipement{inside > 1 ? 's' : ''}
		{#if figures.late}· <span class="text-red-800">{figures.late} en retard</span>
		{:else if figures.soon}· <span class="text-amber-900">{figures.soon} à voir</span>{/if}
	{/if}
{/snippet}

{#snippet detail(node: GraphNode)}
	{@const figures = stats(tree, node.key)}
	{@const links = detailLinks(node)}
	<div class="flex flex-col gap-3">
		<div>
			<p class="text-muted text-xs font-bold tracking-wide uppercase">
				{levelNames[level(node)]}
			</p>
			<h3 class="text-lg font-bold">{node.name}</h3>
			<p class="text-muted text-sm">
				{node.parentKey ? pathOf(tree, node.parentKey) || tree.get('root')?.name : ''}
			</p>
		</div>
		{#if node.kind !== 'root'}
			<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
				<dt class="text-muted">Équipements</dt>
				<dd class="text-right">{contentOf(tree, node.key)}</dd>
				<dt class="text-muted">Valeur d’achat</dt>
				<dd class="text-right">{(figures.valueCents / 100).toLocaleString('fr-FR')} €</dd>
				<dt class="text-muted">Valeur actuelle (indicative)</dt>
				<dd class="text-right">{(figures.netCents / 100).toLocaleString('fr-FR')} €</dd>
				<dt class="text-muted">À faire</dt>
				<dd class="text-right">{figures.late + figures.soon + figures.out}</dd>
			</dl>
		{/if}
		<div class="flex flex-wrap gap-2 empty:hidden">
			{#if links.open}<Button href={links.open} variant="secondary">Ouvrir la fiche</Button>{/if}
			{#if access.write && links.edit}
				<Button href={links.edit} variant="secondary">Modifier</Button>
			{/if}
			{#each links.adds as add (add.href)}
				<Button href={add.href} variant="secondary">{add.label}</Button>
			{/each}
		</div>
		{#if editing && movable(node)}
			{@const choices = targetsFor(tree, node.key)
				.map((each) => ({ key: each.key, path: pathOf(tree, each.key) }))
				.sort((a, b) => a.path.localeCompare(b.path, 'fr'))}
			<div class="flex flex-col gap-1">
				<label for="move-to" class="font-medium">Déplacer vers…</label>
				<div class="flex gap-2">
					<select id="move-to" class="{fullControl} min-w-0 flex-1" bind:value={target}>
						<option value="">Choisir la destination</option>
						{#each choices as choice (choice.key)}
							<option value={choice.key}>{choice.path}</option>
						{/each}
					</select>
					<Button
						type="button"
						variant="secondary"
						disabled={!target}
						onclick={() => {
							move(node.key, target);
							target = '';
						}}
					>
						Déplacer
					</Button>
				</div>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet card(node: GraphNode, style: string)}
	{@const kids = hasKids(node.key)}
	{@const drop = dropTargets.has(node.key)}
	<div
		data-drop={node.key}
		class="absolute flex rounded-lg border border-l-[6px] border-slate-300 bg-white shadow-xs {bar[
			level(node)
		]} {wasMoved(node.key) ? 'border-dashed bg-amber-50' : ''} {selectedKey === node.key
			? 'ring-3 ring-indigo-300'
			: ''} {drag?.started && !drop && drag.key !== node.key ? 'opacity-35' : ''} {drop
			? 'outline-2 outline-offset-2 outline-cyan-700 outline-dashed'
			: ''} {over === node.key ? 'bg-cyan-100 outline-solid' : ''}"
		{style}
	>
		<button
			type="button"
			class="flex min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-md px-2 text-left {editing &&
			movable(node)
				? 'cursor-grab touch-none'
				: ''}"
			aria-pressed={selectedKey === node.key}
			data-grab={editing && movable(node) ? '' : undefined}
			onclick={() => select(node.key)}
			onpointerdown={(event) => {
				if (editing && movable(node) && event.button === 0) {
					drag = { key: node.key, x: event.clientX, y: event.clientY, started: false };
				}
			}}
		>
			<span class="truncate text-sm leading-tight font-semibold">
				<span class="sr-only">{levelNames[level(node)]} </span>{node.name}
			</span>
			<span class="text-muted truncate text-xs leading-tight">{@render sub(node)}</span>
		</button>
		{#if kids}
			<button
				type="button"
				class="text-muted w-8 cursor-pointer rounded-r-md border-l border-slate-300 bg-slate-50"
				aria-expanded={open.has(node.key)}
				aria-label="{open.has(node.key) ? 'Replier' : 'Déplier'} {node.name}"
				onclick={() => toggle(node.key)}
			>
				{open.has(node.key) ? '⌄' : '›'}
			</button>
		{/if}
	</div>
{/snippet}

{#snippet row(node: GraphNode, depth: number)}
	{@const kids = hasKids(node.key)}
	<li style="margin-left:{depth > 0 && depth <= 4 ? 14 : 0}px" class="min-w-0">
		<div
			class="mb-1.5 flex min-h-13 rounded-lg border border-l-[6px] border-slate-300 bg-white {bar[
				level(node)
			]} {wasMoved(node.key) ? 'border-dashed bg-amber-50' : ''} {selectedKey === node.key
				? 'ring-3 ring-indigo-300'
				: ''}"
		>
			<button
				type="button"
				class="flex min-w-0 flex-1 cursor-pointer flex-col justify-center px-3 py-1 text-left"
				aria-expanded={selectedKey === node.key}
				onclick={() => select(node.key)}
			>
				<span class="text-muted text-xs font-bold tracking-wide uppercase">
					{levelNames[level(node)]}
				</span>
				<span class="font-semibold">{node.name}</span>
				<span class="text-muted text-sm">{@render sub(node)}</span>
			</button>
			{#if kids}
				<button
					type="button"
					class="text-muted w-12 cursor-pointer rounded-r-md border-l border-slate-300 bg-slate-50 text-lg"
					aria-expanded={open.has(node.key)}
					aria-label="{open.has(node.key) ? 'Replier' : 'Déplier'} {node.name}"
					onclick={() => toggle(node.key)}
				>
					{open.has(node.key) ? '⌄' : '›'}
				</button>
			{/if}
		</div>
		{#if selectedKey === node.key}
			<div class="mb-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3">
				{@render detail(node)}
			</div>
		{/if}
		{#if open.has(node.key)}
			<ul class="m-0 list-none p-0">
				{#each childrenOf(tree, node.key).filter((kid) => !onlyAction || needsAction(tree, kid.key)) as kid (kid.key)}
					{@render row(kid, depth + 1)}
				{/each}
			</ul>
		{/if}
	</li>
{/snippet}

{#if editing}
	<p class="rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950">
		<strong>Réorganisation.</strong>
		Ce qui bouge devient <strong>jaune</strong> et reste à enregistrer : rien n’est écrit avant «
		Appliquer ». Un équipement ou un ensemble se range dans un parc, une famille ou un ensemble
		(trois niveaux au plus), un parc dans une famille.
		{#if narrow}Touchez un élément, puis « Déplacer vers… ».{:else}Glissez un parc, un ensemble ou
			un équipement sur sa nouvelle place, ou choisissez-la dans le panneau de droite.{/if}
	</p>
{/if}

<div bind:this={stage} class="flex flex-col gap-6 {full ? 'bg-surface h-screen gap-4 p-4' : ''}">
	<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
		<span class="text-muted">Afficher jusqu’aux :</span>
		<div class="flex flex-wrap gap-1" role="group" aria-label="Profondeur">
			{#each [1, 2, 3, equipmentColumn] as depth (depth)}
				<Button type="button" variant="secondary" onclick={() => showDepth(depth)}>
					{levelPlurals[depth]}
				</Button>
			{/each}
		</div>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={onlyAction} />
			Seulement ce qui demande une action
		</label>
		{#if !editing}
			<label class="flex items-center gap-2">
				<input type="checkbox" bind:checked={showLeft} onchange={openWhatLeft} />
				Afficher aussi le matériel sorti du parc
			</label>
		{/if}
		{#if canEdit && !startsEditable}
			<Button type="button" variant="secondary" aria-pressed={editing} onclick={leaveOrEnter}>
				{editing ? 'Quitter la réorganisation' : 'Réorganiser'}
			</Button>
		{/if}
		{#if canFull}
			<Button type="button" variant="secondary" aria-pressed={full} onclick={toggleFull}>
				{full ? 'Quitter le plein écran' : 'Plein écran'}
			</Button>
		{/if}
	</div>

	{#if !ready}
		<Card><p class="text-muted">Chargement du graphe…</p></Card>
		<noscript>
			<Card>
				<p>
					Le graphe demande JavaScript. Les mêmes informations se lisent dans la
					<a href="/inventaire">liste de l’inventaire</a> et dans le
					<a href="/inventaire/classement">classement</a>.
				</p>
			</Card>
		</noscript>
	{:else}
		<div
			class="grid gap-4 {full
				? 'min-h-0 flex-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_14rem]'
				: 'items-start lg:grid-cols-[minmax(0,1fr)_20rem]'}"
		>
			<section
				class="min-w-0 {full ? 'flex min-h-0 flex-col' : ''}"
				aria-label="Graphe de l’inventaire"
			>
				<!-- Focusable so that the keyboard can scroll it -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					bind:this={viewport}
					role="region"
					tabindex="0"
					aria-label="Zone du graphe, défilable"
					onpointerdown={panStart}
					class="border-line overflow-auto rounded-2xl border bg-white {full
						? 'min-h-0 flex-1'
						: 'max-h-[72vh]'} {narrow ? 'max-h-none p-2' : 'px-2 pb-4'} {!narrow &&
						(pan?.moved ? 'cursor-grabbing select-none' : 'cursor-grab')}"
				>
					{#if narrow}
						<ul class="m-0 list-none p-0">
							{@render row(tree.get('root')!, 0)}
						</ul>
					{:else}
						<div
							class="relative"
							style="width:{(used.length - 1) * column + width}px;height:{top +
								layout.rows * (height + gap)}px"
						>
							<svg
								class="pointer-events-none absolute inset-0"
								width={(used.length - 1) * column + width}
								height={top + layout.rows * (height + gap)}
								aria-hidden="true"
							>
								{#each [...layout.positions] as [key, place] (key)}
									{@const parent = tree.get(key)?.parentKey}
									{@const from = parent ? layout.positions.get(parent) : undefined}
									{#if from}
										{@const x1 = slot(from.column) * column + width}
										{@const y1 = top + from.row * (height + gap) + height / 2}
										{@const x2 = slot(place.column) * column}
										{@const y2 = top + place.row * (height + gap) + height / 2}
										<path
											d="M{x1} {y1} C{(x1 + x2) / 2} {y1} {(x1 + x2) / 2} {y2} {x2} {y2}"
											class="fill-none stroke-slate-400"
											stroke-width="1.5"
										/>
									{/if}
								{/each}
							</svg>
							{#each used as index (index)}
								<p
									class="text-muted absolute pt-2 text-xs font-bold tracking-wide uppercase"
									style="left:{slot(index) * column}px"
								>
									{index === 0 ? levelNames[0] : levelPlurals[index]}
								</p>
							{/each}
							{#each [...layout.positions] as [key, place] (key)}
								{@render card(
									tree.get(key)!,
									`left:${slot(place.column) * column}px;top:${top + place.row * (height + gap)}px;width:${width}px;height:${height}px`
								)}
							{/each}
						</div>
					{/if}
				</div>
				<p class="text-muted mt-2 flex flex-wrap gap-x-4 text-sm">
					<span><i class="mr-1 inline-block size-2 rounded-full bg-green-700"></i>en service</span>
					<span>
						<i class="mr-1 inline-block size-2 rounded-full bg-amber-700"></i>à contrôler bientôt
					</span>
					<span>
						<i class="mr-1 inline-block size-2 rounded-full bg-red-700"></i>en retard ou hors
						service
					</span>
				</p>
			</section>

			<aside class="flex min-w-0 flex-col gap-4 {full ? 'overflow-auto' : ''}" aria-live="polite">
				{#if !narrow}
					<Card>
						{#if selected}
							{@render detail(selected)}
						{:else}
							<h2>Aucun élément choisi</h2>
							<p class="text-muted">
								Cliquez sur un élément pour voir ses chiffres, ouvrir sa fiche{access.write
									? ' ou la modifier'
									: ''}{editing ? ', ou le déplacer sans souris' : ''}.
							</p>
							{#if access.write && !editing}
								<div>
									<Button
										href={here('/inventaire/classement/categorie/nouvelle')}
										variant="secondary"
									>
										Ajouter une famille
									</Button>
								</div>
							{/if}
						{/if}
					</Card>
				{/if}
				{#if editing}
					<section id="pending">
						<Card title="Modifications en attente ({moves.length})">
							{#if moves.length}
								<ul class="m-0 flex list-none flex-col gap-2 p-0">
									{#each moves as move (move.key)}
										{@const family = movedFamily(move.key)}
										<li class="rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm">
											<button
												type="button"
												class="float-right cursor-pointer text-indigo-800 underline"
												onclick={() => undo(move.key)}
											>
												Annuler
											</button>
											<strong>{tree.get(move.key)?.name}</strong>
											<span class="text-muted block">
												{saved.get(saved.get(move.key)!.parentKey!)?.name} → {tree.get(move.to)
													?.name}
											</span>
											{#if family}
												<span class="block text-amber-950">
													⚠ change de famille : {family[0]} → {family[1]} ({records(move.key)} équipement{records(
														move.key
													) > 1
														? 's'
														: ''})
												</span>
											{/if}
										</li>
									{/each}
								</ul>
								<p class="text-muted text-sm">
									Les valeurs d’achat, les amortissements indicatifs, les photos et les étiquettes
									QR ne changent pas.
								</p>
							{:else}
								<p class="text-muted">Aucune. Déposez un élément sur sa nouvelle place.</p>
							{/if}
							<Form action="/inventaire/graphe/reorganiser">
								<input bind:this={hidden} type="hidden" name="moves" value={lines} />
								<div class={actions}>
									<Button disabled={!moves.length}>Appliquer</Button>
									<Button
										type="button"
										variant="secondary"
										disabled={!moves.length}
										onclick={() => (rearranged = null)}
									>
										Tout annuler
									</Button>
								</div>
							</Form>
						</Card>
					</section>
				{/if}
			</aside>
		</div>

		{#if editing && narrow && moves.length}
			<div
				class="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t-2 border-amber-500 bg-amber-50 px-4 py-3"
			>
				<span>
					<strong>{moves.length}</strong> modification{moves.length > 1 ? 's' : ''} non enregistrée{moves.length >
					1
						? 's'
						: ''}
				</span>
				<Button href="#pending">Voir et appliquer</Button>
			</div>
		{/if}
	{/if}
</div>

{#if drag?.started}
	<div
		class="pointer-events-none fixed z-50 rounded-lg border-2 border-amber-700 bg-white px-3 py-1.5 font-semibold shadow-lg"
		style="left:{drag.x + 8}px;top:{drag.y + 8}px"
	>
		{tree.get(drag.key)?.name}
	</div>
{/if}
