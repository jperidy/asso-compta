<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import '../app.css';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Toasts from '#lib/components/ui/Toasts.svelte';
	import Icon, { type IconName } from '#lib/components/ui/Icon.svelte';
	import { roles } from '#lib/domain/labels';
	import { isEnabled } from '#lib/domain/modules';

	let { data, children } = $props();

	let open = $state(false);
	afterNavigate(() => (open = false));

	const links = $derived(
		[
			['/', 'Tableau de bord', 'home'],
			['/depenses', 'Dépenses', 'receipt'],
			['/ventes?type=devis', 'Devis', 'quote'],
			['/ventes?type=factures', 'Factures', 'invoice'],
			['/operations', 'Recettes et caisse', 'wallet'],
			['/banque', 'Banque', 'bank'],
			['/budget', 'Budget', 'chart'],
			['/inventaire', 'Inventaire', 'box'],
			['/contacts', 'Contacts', 'users'],
			['/exports', 'Comptabilité', 'book'],
			...(data.user?.role === 'ADMIN' ? [['/reglages', 'Réglages', 'settings']] : []),
			['/aide', 'Aide', 'help']
		].filter(([href]) => isEnabled(href!, data.disabledModules)) as [string, string, IconName][]
	);

	const current = (href: string) => {
		const [path, query] = href.split('?');
		const samePath = path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path!);
		if (!samePath) return undefined;
		return !query || page.url.search.includes(query) ? 'page' : undefined;
	};

	const bare = $derived(!data.user || page.url.pathname === '/bienvenue');
</script>

<Toasts />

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
			<div class="flex items-center justify-between gap-3 px-5 py-4">
				<p class="flex items-center gap-2 font-bold">
					<span class="bg-primary grid size-9 place-items-center rounded-xl text-white">
						<Icon name="chart" />
					</span>
					Gestion associative
				</p>
				<button
					type="button"
					class="{button} lg:hidden"
					aria-expanded={open}
					aria-controls="menu"
					onclick={() => (open = !open)}
				>
					<Icon name="menu" /> Menu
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
					<ul class="flex flex-col gap-1">
						{#each links as [href, label, icon] (href)}
							<li>
								<a
									{href}
									aria-current={current(href)}
									class="text-muted hover:bg-surface hover:text-ink aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-dark flex items-center gap-3 rounded-lg px-3 py-2 font-medium transition aria-[current=page]:font-semibold"
								>
									<Icon name={icon} />
									{label}
								</a>
							</li>
						{/each}
					</ul>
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
		{@render children()}
	</main>
</div>
