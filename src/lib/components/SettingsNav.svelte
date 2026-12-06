<script lang="ts">
	import { page } from '$app/state';
	import { isEnabled } from '#lib/domain/modules';

	const all = [
		['/reglages', 'Association'],
		['/reglages/documents', 'Devis et factures'],
		['/reglages/prix', 'Contrôle du prix'],
		['/reglages/comptes', 'Catégories et comptes'],
		['/reglages/utilisateurs', 'Utilisateurs'],
		['/reglages/email', 'E-mail'],
		['/reglages/import', 'Reprise de données'],
		['/reglages/ventes-externes', 'Ventes externes'],
		['/reglages/modules', 'Modules'],
		['/reglages/sauvegardes', 'Sauvegardes'],
		['/reglages/controles', 'Contrôles']
	];
	const links = $derived(
		all.filter(([href]) => isEnabled(href!, (page.data.disabledModules as string[]) ?? []))
	);
</script>

<nav aria-label="Réglages">
	<ul class="border-line flex flex-wrap gap-1 rounded-xl border bg-white p-1">
		{#each links as [href, label] (href)}
			<li>
				<a
					{href}
					aria-current={page.url.pathname === href ? 'page' : undefined}
					class="text-muted hover:bg-surface aria-[current=page]:bg-primary aria-[current=page]:text-white block rounded-lg px-3 py-1.5 text-sm font-medium"
				>
					{label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
