<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import '../app.css';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { goBackTo, trackPages } from '#lib/components/back';
	import { rowLink } from '#lib/components/rows';
	import QueueBanner from '#lib/components/QueueBanner.svelte';
	import UnsavedGuard from '#lib/components/UnsavedGuard.svelte';
	import { showCurrent } from '#lib/components/ui/slide';
	import Toasts from '#lib/components/ui/Toasts.svelte';
	import Icon, { type IconName } from '#lib/components/ui/Icon.svelte';
	import { appOf, currentTab } from '#lib/domain/apps';
	import OpenTill from '#lib/components/OpenTill.svelte';
	import { levelForPath } from '#lib/domain/permissions';
	import { appsOf, countersByApp, mainOf } from '#lib/domain/platform';

	let { data, children } = $props();

	let appMenu = $state<HTMLDetailsElement>();
	let userMenu = $state<HTMLDetailsElement>();
	// Refreshed apart from the page, which must not reload under someone filling a form
	let counters = $derived(data.counters);
	const refreshCounters = async () => {
		if (!data.user || document.visibilityState !== 'visible') return;
		try {
			// A redirection (session over, setup unfinished) is not followed: nothing to read there
			const answer = await fetch('/compteurs', { redirect: 'manual' });
			if (answer.ok) counters = await answer.json();
		} catch {
			// Offline: the next turn will tell
		}
	};
	// The layout already brings them with every page: this is only for a page left open
	$effect(() => {
		const timer = setInterval(refreshCounters, 60_000);
		document.addEventListener('visibilitychange', refreshCounters);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refreshCounters);
		};
	});
	const closeMenus = () => {
		if (appMenu) appMenu.open = false;
		if (userMenu) userMenu.open = false;
	};
	trackPages();
	afterNavigate(closeMenus);

	const context = $derived({
		disabledModules: data.disabledModules,
		hasArchives: data.hasArchives,
		worktime: data.worktime,
		ownTime: data.ownTime
	});
	const apps = $derived(appsOf(data.user, context));
	const waiting = $derived(countersByApp(counters));
	const total = $derived(Object.values(waiting).reduce((sum, count) => sum + count, 0));
	const here = $derived(apps.find((app) => app.id === appOf(page.url.pathname)?.id));
	const shownTabs = $derived(
		here?.tabs.filter(
			(entry) => !entry.full || levelForPath(data.user?.access, entry.href) === 'write'
		) ?? []
	);
	// A document says itself whether it is a quote: its address does not
	const asked = $derived(page.data.sale?.kind === 'QUOTE' ? '?type=devis' : page.url.search);
	const tab = $derived(here && currentTab(here.tabs, page.url.pathname, asked));

	const main = $derived(mainOf(here, data.user, context));
	// The till takes the whole screen, with its own way out
	const till = $derived(page.url.pathname === '/comptoir' && Boolean(data.user));

	const onHome = $derived(page.url.pathname === '/');
	const bare = $derived(!data.user || page.url.pathname === '/bienvenue');
</script>

{#if !till}<Toasts />{/if}
<UnsavedGuard />

<svelte:document
	onvisibilitychange={refreshCounters}
	onkeydown={(event) => event.key === 'Escape' && closeMenus()}
	onclickcapture={(event) => {
		const plain =
			event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
		// A click on a row of a table follows the link of its first cell
		const row = plain ? rowLink(event.target) : null;
		if (row) {
			event.stopPropagation();
			row.click();
			return;
		}
		// A link to the page just left, inside the content, is a way back: same place on the page
		const link = (event.target as Element).closest?.('main a[href]');
		if (
			link instanceof HTMLAnchorElement &&
			plain &&
			!link.target &&
			!link.download &&
			goBackTo(link.href)
		) {
			event.preventDefault();
		}
	}}
	onclick={(event) => {
		const target = event.target as Node;
		if (appMenu?.open && !appMenu.contains(target)) appMenu.open = false;
		if (userMenu?.open && !userMenu.contains(target)) userMenu.open = false;
	}}
/>

<a
	href="#content"
	class="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:p-3"
>
	Aller au contenu
</a>

{#snippet pastille(count: number | undefined, label: string)}
	{#if count}
		<span class="bg-primary rounded-full px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
			{count}<span class="sr-only"> {label}</span>
		</span>
	{/if}
{/snippet}

<div class="min-h-screen">
	{#if !bare && !till}
		<header class="border-line sticky top-0 z-20 border-b bg-white print:hidden">
			<div class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:px-8">
				<details bind:this={appMenu} class="relative">
					<summary class="{button} list-none [&::-webkit-details-marker]:hidden max-sm:px-3">
						<Icon name="grid" /> <span class="max-sm:sr-only">Applications</span>
					</summary>
					<div
						class="border-line absolute top-full left-0 z-30 mt-2 w-[min(24rem,92vw)] rounded-2xl border bg-white p-3 shadow-xl"
					>
						<a
							href="/"
							aria-current={onHome ? 'page' : undefined}
							class="hover:bg-primary-soft flex items-center gap-2 rounded-lg px-2 py-2 font-semibold aria-[current=page]:bg-primary-soft"
						>
							<Icon name="home" /> Accueil
						</a>
						<hr class="border-line my-2" />
						<nav aria-label="Applications">
							<ul class="grid grid-cols-3 gap-1">
								{#each apps as app (app.id)}
									<li>
										<a
											href={app.home}
											aria-current={app.id === here?.id ? 'page' : undefined}
											class="hover:bg-primary-soft aria-[current=page]:bg-primary-soft flex flex-col items-center gap-1.5 rounded-xl px-1 py-3 text-center text-sm font-semibold"
										>
											<span
												class="bg-primary-soft text-primary-dark grid size-10 place-items-center rounded-xl"
											>
												<Icon name={app.icon as IconName} />
											</span>
											{app.label}
											{@render pastille(waiting[app.id], 'à traiter')}
										</a>
									</li>
								{/each}
							</ul>
						</nav>
					</div>
				</details>

				<!-- On a phone, inside an application, its name needs the room; the menu leads home -->
				<a href="/" class={['flex min-w-0 items-center gap-2 font-bold', here && 'max-sm:hidden']}>
					<span class="bg-primary grid size-9 shrink-0 place-items-center rounded-xl text-white">
						<Icon name="chart" />
					</span>
					<span class={here ? 'sr-only' : 'max-sm:sr-only'}>Gestion associative</span>
				</a>
				{#if here}
					<a
						href={here.home}
						class="border-line flex min-w-0 items-center gap-2 font-bold sm:border-l sm:pl-3"
					>
						<span
							class="bg-primary-soft text-primary-dark grid size-9 shrink-0 place-items-center rounded-xl max-sm:hidden"
						>
							<Icon name={here.icon as IconName} />
						</span>
						<span class="truncate">{here.label}</span>
					</a>
				{/if}

				<form
					action="/recherche"
					role="search"
					class="flex min-w-0 flex-1 justify-center max-sm:hidden"
				>
					<label class="relative block w-full max-w-md">
						<span class="sr-only">Chercher partout</span>
						<input
							type="search"
							name="q"
							value={page.url.pathname === '/recherche'
								? (page.url.searchParams.get('q') ?? '')
								: ''}
							placeholder="Chercher partout…"
							autocomplete="off"
							class="border-line bg-surface focus:bg-white h-11 w-full rounded-lg border px-3"
						/>
					</label>
				</form>
				<span class="flex-1 sm:hidden"></span>

				<a href="/recherche" class="{button} shrink-0 sm:hidden" aria-label="Chercher partout">
					<Icon name="search" />
				</a>
				<a href="/" class="{button} relative shrink-0 max-sm:px-3">
					<Icon name="bell" />
					<span class="max-sm:sr-only">À faire</span>
					{@render pastille(total, 'à traiter')}
				</a>

				<details bind:this={userMenu} class="relative shrink-0">
					<summary class="{button} list-none [&::-webkit-details-marker]:hidden max-sm:px-3">
						<Icon name="users" />
						<span class="max-w-40 truncate max-sm:sr-only">{data.user!.name}</span>
					</summary>
					<form
						method="POST"
						action="/deconnexion"
						class="border-line absolute top-full right-0 z-30 mt-2 flex w-64 flex-col gap-2 rounded-2xl border bg-white p-4 shadow-xl"
					>
						<p class="text-sm">
							<strong class="block">{data.user!.name}</strong>
						</p>
						<a
							href="/profil"
							aria-current={page.url.pathname === '/profil' ? 'page' : undefined}
							class="text-primary-dark font-medium underline"
						>
							Mon profil
						</a>
						<a href="/aide" class="text-primary-dark font-medium underline">Aide</a>
						<button class={button}><Icon name="logout" /> Se déconnecter</button>
					</form>
				</details>
			</div>

			{#if here && tab}
				<div class="mx-auto flex max-w-6xl items-center gap-3 px-4 sm:px-8">
					<nav aria-label={here.label} class="min-w-0 flex-1">
						<!-- On a phone the cut edge fades: there is more to the right -->
						<ul
							class="relative -mb-px flex gap-1 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] max-sm:pr-8"
							{@attach showCurrent(tab.href)}
						>
							{#each shownTabs as entry (entry.href)}
								<li class="shrink-0">
									<a
										href={entry.href}
										aria-current={entry.href === tab.href ? 'page' : undefined}
										class="text-muted hover:text-ink aria-[current=page]:border-primary aria-[current=page]:text-primary-dark flex items-center gap-2 border-b-[3px] border-transparent px-3 py-2.5 font-semibold"
									>
										{entry.label}
										{@render pastille(counters[entry.href], 'à traiter')}
									</a>
								</li>
							{/each}
						</ul>
					</nav>
					{#if main}<OpenTill href={main.href} label={main.label} />{/if}
				</div>
			{/if}
		</header>
	{/if}

	<main
		id="content"
		tabindex="-1"
		class={[
			'mx-auto flex w-full min-w-0 flex-col',
			till ? 'gap-4 p-3 sm:p-4' : 'gap-6 px-4 py-6 sm:px-8 sm:py-8',
			// Rows that open a record on click show it
			'[&_tbody_tr:has(>:first-child_a[href])]:cursor-pointer [&_tbody_tr:has(>:first-child_a[href]):hover]:bg-surface',
			bare
				? 'max-w-xl'
				: !till && (page.url.pathname === '/actions/planning' ? 'max-w-[100rem]' : 'max-w-6xl')
		]}
	>
		{#if data.queue}<QueueBanner {...data.queue} />{/if}
		{@render children()}
	</main>
</div>
