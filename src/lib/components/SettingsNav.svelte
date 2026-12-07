<script lang="ts">
	import { page } from '$app/state';

	const groups = [
		{
			title: 'Association',
			links: [
				['/reglages', 'Identité'],
				['/reglages/utilisateurs', 'Utilisateurs'],
				['/reglages/email', 'E-mail']
			]
		},
		{
			title: 'Facturation et comptes',
			links: [
				['/reglages/documents', 'Devis et factures'],
				['/reglages/prix', 'Contrôle du prix'],
				['/reglages/comptes', 'Catégories et comptes']
			]
		},
		{
			title: 'Données',
			links: [
				['/reglages/import', 'Reprise de données'],
				['/reglages/sauvegardes', 'Sauvegardes'],
				['/reglages/controles', 'Contrôles']
			]
		},
		{ title: 'Application', links: [['/reglages/modules', 'Modules']] }
	];
</script>

<nav aria-label="Réglages">
	<ul class="border-line flex flex-wrap gap-x-8 gap-y-3 rounded-xl border bg-white p-3">
		{#each groups as group (group.title)}
			<li>
				<p class="text-muted px-3 text-xs font-semibold uppercase">{group.title}</p>
				<ul class="flex flex-wrap gap-1">
					{#each group.links as [href, label] (href)}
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
			</li>
		{/each}
	</ul>
</nav>
