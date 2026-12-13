<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import '../app.css';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import QueueBanner from '#lib/components/QueueBanner.svelte';
	import Toasts from '#lib/components/ui/Toasts.svelte';
	import Icon, { type IconName } from '#lib/components/ui/Icon.svelte';
	import { roles } from '#lib/domain/labels';
	import { isEnabled } from '#lib/domain/modules';
	import { canSee } from '#lib/domain/permissions';

	let { data, children } = $props();

	let open = $state(false);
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
	$effect(() => {
		const timer = setInterval(refreshCounters, 30_000);
		return () => clearInterval(timer);
	});
	afterNavigate(() => {
		open = false;
		void refreshCounters();
	});

	type Link = [href: string, label: string, icon: IconName];

	// Grouped by what the person is doing: spending, earning, following the money, the association
	const sections = $derived(
		(
			[
				{ title: '', links: [['/', 'Tableau de bord', 'home']] },
				{ title: 'Dépenses', links: [['/depenses', 'Factures et frais', 'receipt']] },
				{
					title: 'Recettes',
					links: [
						['/ventes?type=devis', 'Devis', 'quote'],
						['/ventes?type=factures', 'Factures clients', 'invoice'],
						['/comptoir', 'Caisse enregistreuse', 'invoice'],
						['/operations', 'Autres recettes', 'invoice']
					]
				},
				{
					title: 'Suivi de l’argent',
					links: [
						['/banque', 'Banque', 'bank'],
						['/caisse', 'Caisse', 'wallet'],
						['/emprunts', 'Emprunts', 'bank'],
						['/budget', 'Budget', 'chart'],
						['/exports', 'Comptabilité', 'book'],
						['/archives', 'Archives', 'box']
					]
				},
				{
					title: 'Association',
					links: [
						['/contacts', 'Contacts', 'users'],
						['/conventions', 'Conventions', 'file'],
						['/inventaire', 'Inventaire', 'box'],
						['/temps', 'Temps de travail', 'calendar']
					]
				},
				{
					title: '',
					links: [
						...(data.user?.role === 'ADMIN' ? [['/reglages', 'Réglages', 'settings']] : []),
						['/aide', 'Aide', 'help']
					]
				}
			] as { title: string; links: Link[] }[]
		)
			.map(({ title, links }) => ({
				title,
				links: links.filter(
					([href]) =>
						isEnabled(href, data.disabledModules) &&
						(href !== '/archives' || data.hasArchives) &&
						(href !== '/temps' || data.worktime) &&
						(!data.user || canSee(data.user.role, data.user.permissions, href))
				)
			}))
			.filter(({ links }) => links.length)
	);

	const current = (href: string) => {
		const [path, query] = href.split('?');
		const samePath = path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path!);
		if (!samePath) return undefined;
		return !query || page.url.search.includes(query) ? 'page' : undefined;
	};

	// Announced in the header too, where the menu is folded away on a phone
	const upcoming = $derived(
		isEnabled('/inventaire', data.disabledModules) &&
			data.user &&
			canSee(data.user.role, data.user.permissions, '/inventaire')
			? (counters['/inventaire'] ?? 0)
			: 0
	);

	const bare = $derived(!data.user || page.url.pathname === '/bienvenue');
</script>

<Toasts />

<svelte:document onvisibilitychange={refreshCounters} />

<a
	href="#content"
	class="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:p-3"
>
	Aller au contenu
</a>

<div class={['min-h-screen', !bare && 'print:block! lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]']}>
	{#if !bare}
		<header
			class="border-line border-b bg-white print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0"
		>
			<div class="flex items-center gap-2 px-4 py-4 lg:flex-wrap lg:gap-3 lg:px-5">
				<p class="mr-auto flex min-w-0 items-center gap-2 font-bold lg:w-full">
					<span class="bg-primary grid size-9 shrink-0 place-items-center rounded-xl text-white">
						<Icon name="chart" />
					</span>
					Gestion associative
				</p>
				{#if upcoming}
					<a
						href="/inventaire/maintenances"
						class="{button} relative shrink-0 max-lg:px-3 lg:w-full"
					>
						<Icon name="bell" />
						<span class="max-lg:sr-only">Matériel à faire</span>
						<span
							class="bg-primary rounded-full px-2 py-0.5 text-xs font-semibold text-white tabular-nums max-lg:absolute max-lg:-top-2 max-lg:-right-2"
						>
							{upcoming}
						</span>
					</a>
				{/if}
				<button
					type="button"
					class="{button} shrink-0 max-sm:px-3 lg:hidden"
					aria-expanded={open}
					aria-controls="menu"
					onclick={() => (open = !open)}
				>
					<Icon name="menu" /> <span class="max-sm:sr-only">Menu</span>
				</button>
			</div>
			<div
				id="menu"
				class={[
					'flex-1 flex-col justify-between overflow-y-auto px-3 pb-4 lg:flex',
					open ? 'flex' : 'hidden'
				]}
			>
				<nav aria-label="Menu principal">
					{#each sections as { title, links }, index (index)}
						{#if title}
							<p class="text-muted mt-4 px-3 pb-1 text-xs font-semibold uppercase">{title}</p>
						{/if}
						<ul class={['flex flex-col gap-1', !title && index > 0 && 'mt-4']}>
							{#each links as [href, label, icon] (href)}
								<li>
									<a
										{href}
										aria-current={current(href)}
										class="text-muted hover:bg-surface hover:text-ink aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-dark flex items-center gap-3 rounded-lg px-3 py-2 font-medium transition aria-[current=page]:font-semibold"
									>
										<Icon name={icon} />
										<span class="flex-1">{label}</span>
										{#if counters[href]}
											<span
												class="bg-primary rounded-full px-2 py-0.5 text-xs font-semibold text-white tabular-nums"
											>
												{counters[href]}<span class="sr-only"> à traiter</span>
											</span>
										{/if}
									</a>
								</li>
							{/each}
						</ul>
					{/each}
				</nav>
				<form
					method="POST"
					action="/deconnexion"
					class="border-line mt-4 flex flex-col gap-2 border-t px-2 pt-4"
				>
					<p class="text-sm">
						<strong class="block">{data.user!.name}</strong>
						<span class="text-muted">{roles[data.user!.role]}</span>
					</p>
					<a
						href="/profil"
						aria-current={current('/profil')}
						class="text-primary-dark font-medium underline"
					>
						Mon profil
					</a>
					<button class={button}><Icon name="logout" /> Se déconnecter</button>
				</form>
			</div>
		</header>
	{/if}

	<main
		id="content"
		tabindex="-1"
		class={[
			'mx-auto flex w-full min-w-0 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8',
			bare ? 'max-w-xl' : 'max-w-6xl'
		]}
	>
		{#if data.queue}<QueueBanner {...data.queue} />{/if}
		{@render children()}
	</main>
</div>
