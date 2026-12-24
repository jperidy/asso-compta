const P = {
	receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
	file: ['M7 3h7l4 4v14H7z', 'M14 3v4h4', 'M9 12h6', 'M9 16h6'],
	till: ['M4 9h16v10H4z', 'M7 9V5h10v4', 'M8 13h2', 'M12 13h2', 'M16 13h.01'],
	bank: ['M3 10l9-6 9 6', 'M5 10v8', 'M9 10v8', 'M15 10v8', 'M19 10v8', 'M3 20h18'],
	chart: ['M4 20V4', 'M4 20h16', 'M8 16v-5', 'M12 16V8', 'M16 16v-3'],
	book: ['M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z', 'M5 17a3 3 0 013-3h11'],
	wrench: ['M14 6a4 4 0 005 5l-9 9a2 2 0 01-3-3l9-9a4 4 0 00-2-2z'],
	card: ['M3 6h18v12H3z', 'M3 10h18', 'M7 15h4'],
	search: ['M11 18a7 7 0 100-14 7 7 0 000 14z', 'M20 20l-4-4'],
	users: [
		'M9 11a3 3 0 100-6 3 3 0 000 6z',
		'M3 20c0-3 3-5 6-5s6 2 6 5',
		'M16 6a3 3 0 010 6',
		'M18 15c2 .6 3 2.3 3 5'
	],
	clock: ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 7v5l3 2'],
	grid: [
		'M4 4h4v4H4z',
		'M10 4h4v4h-4z',
		'M16 4h4v4h-4z',
		'M4 10h4v4H4z',
		'M10 10h4v4h-4z',
		'M16 10h4v4h-4z',
		'M4 16h4v4H4z',
		'M10 16h4v4h-4z',
		'M16 16h4v4h-4z'
	],
	sliders: ['M4 7h10', 'M18 7h2', 'M4 17h2', 'M10 17h10', 'M16 5v4', 'M8 15v4'],
	bell: ['M6 16v-5a6 6 0 1112 0v5l2 2H4z', 'M10 21h4'],
	help: [
		'M12 21a9 9 0 100-18 9 9 0 000 18z',
		'M9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.500 1-1.500 2',
		'M12 17h.01'
	],
	home: ['M4 11l8-7 8 7', 'M6 10v10h12V10'],
	mail: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
	plus: ['M12 5v14', 'M5 12h14'],
	down: ['M6 9l6 6 6-6'],
	logout: ['M10 4H5v16h5', 'M15 8l4 4-4 4', 'M19 12H9']
};
const ic = (n, cls = '') =>
	`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n].map((d) => `<path d="${d}"/>`).join('')}</svg>`;

const APPS = [
	{
		id: 'caisse',
		name: 'Caisse',
		icon: 'till',
		c: '#0f766e',
		s: '#ccfbf1',
		d: 'Encaisser, clôturer la journée, compter les espèces',
		file: 'application.html?app=caisse',
		tabs: ['Encaisser', 'Journée', 'Comptages', 'Produits'],
		cTabs: 3
	},
	{
		id: 'depenses',
		name: 'Dépenses',
		icon: 'receipt',
		c: '#b45309',
		s: '#fef3c7',
		d: 'Factures fournisseurs, notes de frais, justificatifs',
		file: 'application.html?app=depenses',
		tabs: ['Vue d’ensemble', 'Factures', 'Notes de frais', 'Brouillons', 'Justificatifs']
	},
	{
		id: 'ventes',
		name: 'Ventes',
		icon: 'file',
		c: '#4338ca',
		s: '#e0e7ff',
		d: 'Devis, factures clients, autres recettes',
		file: 'application.html?app=ventes',
		tabs: [
			'Vue d’ensemble',
			'Devis',
			'Factures',
			'Produits et tarifs',
			'Autres recettes',
			'Chiffre d’affaires'
		]
	},
	{
		id: 'adhesions',
		name: 'Adhésions',
		icon: 'card',
		c: '#a21caf',
		s: '#fae8ff',
		d: 'Adhérents, cotisations, reçus fiscaux',
		file: 'adherents.html',
		tabHref: (i) => (i === 0 ? 'adherents.html' : 'application.html?app=adhesions&tab=' + i),
		tabs: ['Adhérents', 'Cotisations', 'Reçus fiscaux']
	},
	{
		id: 'banque',
		name: 'Trésorerie',
		icon: 'bank',
		c: '#0369a1',
		s: '#e0f2fe',
		d: 'Banque, espèces et chèques, virements, emprunts',
		file: 'application.html?app=banque',
		tabs: [
			'Vue d’ensemble',
			'À traiter',
			'Relevés',
			'Espèces et chèques',
			'Règles',
			'Virements',
			'Emprunts'
		]
	},
	{
		id: 'budget',
		name: 'Budget',
		icon: 'chart',
		c: '#7e22ce',
		s: '#f3e8ff',
		d: 'Prévisionnel, trésorerie prévue, financeurs',
		file: 'application.html?app=budget',
		tabs: [
			'Synthèse',
			'Trésorerie',
			'Reste prévu',
			'Hypothèses',
			'Financeurs',
			'Investissements',
			'Versions'
		]
	},
	{
		id: 'compta',
		name: 'Comptabilité',
		icon: 'book',
		c: '#475569',
		s: '#e2e8f0',
		d: 'Exports, écritures diverses, clôture, archives',
		file: 'application.html?app=compta',
		tabs: ['Exports', 'Écritures diverses', 'Régularisations', 'Subventions', 'Clôture', 'Archives']
	},
	{
		id: 'materiel',
		name: 'Matériel',
		icon: 'wrench',
		c: '#be123c',
		s: '#ffe4e6',
		d: 'Inventaire, maintenances, valeurs',
		file: 'application.html?app=materiel',
		tabs: ['Inventaire', 'Maintenances', 'Valeurs', 'Classement', 'Import'],
		cTabs: 2
	},
	{
		id: 'equipe',
		name: 'Équipe',
		icon: 'clock',
		c: '#15803d',
		s: '#dcfce7',
		d: 'Mes heures, planning, contrats',
		file: 'application.html?app=equipe',
		tabs: ['Mes heures', 'Planifier', 'Contrats'],
		cTabs: 1
	},
	{
		id: 'partenaires',
		name: 'Partenaires',
		icon: 'users',
		c: '#c2410c',
		s: '#ffedd5',
		d: 'Contacts, conventions et subventions',
		file: 'application.html?app=partenaires',
		tabs: ['Contacts', 'Conventions']
	},
	{
		id: 'communication',
		name: 'Communication',
		icon: 'mail',
		c: '#03797e',
		s: '#ccf3f4',
		d: 'Écrire aux adhérents, choisir le public, suivre les envois',
		file: 'communication.html',
		tabHref: (i) => 'communication.html?tab=' + i,
		tabs: ['Envois', 'Audiences', 'Adresses'],
		cTabs: 1
	},
	{
		id: 'admin',
		name: 'Administration',
		icon: 'sliders',
		c: '#334155',
		s: '#f1f5f9',
		d: 'Utilisateurs, modules, sauvegardes, mise à jour',
		file: 'acces.html',
		tabs: ['Association', 'Utilisateurs', 'Modules', 'Comptes', 'Sauvegardes', 'Mise à jour']
	}
];
const app = (id) => APPS.find((a) => a.id === id);
const style = (a) => `--c:${a.c};--s:${a.s}`;
const chip = (a) => `<span class="chip" style="${style(a)}">${ic(a.icon)}</span>`;

/* Niveaux : w complet, c saisie limitée, r lecture, n aucun */
const LEVELS = { w: 'Complet', c: 'Saisie limitée', r: 'Lecture seule', n: 'Aucun accès' };
const PROFILES = {
	admin: {
		label: 'Administrateur',
		d: 'Tout, y compris les réglages',
		lv: {
			adhesions: 'w',
			caisse: 'w',
			depenses: 'w',
			ventes: 'w',
			banque: 'w',
			budget: 'w',
			compta: 'w',
			materiel: 'w',
			equipe: 'w',
			partenaires: 'w',
			communication: 'w',
			admin: 'w'
		}
	},
	directeur: {
		label: 'Direction',
		d: 'Tout piloter, justifier les écarts de caisse',
		lv: {
			adhesions: 'w',
			caisse: 'w',
			depenses: 'w',
			ventes: 'w',
			banque: 'w',
			budget: 'w',
			compta: 'w',
			materiel: 'w',
			equipe: 'w',
			partenaires: 'w',
			communication: 'w',
			admin: 'n'
		}
	},
	tresorier: {
		label: 'Trésorier·ère',
		d: 'Gère l’argent au quotidien',
		lv: {
			adhesions: 'w',
			caisse: 'w',
			depenses: 'w',
			ventes: 'w',
			banque: 'w',
			budget: 'r',
			compta: 'w',
			materiel: 'r',
			equipe: 'r',
			partenaires: 'w',
			communication: 'r',
			admin: 'n'
		}
	},
	chef: {
		label: 'Responsable d’activité',
		d: 'Prévoit, planifie, suit le matériel',
		lv: {
			adhesions: 'n',
			caisse: 'n',
			depenses: 'c',
			ventes: 'r',
			banque: 'n',
			budget: 'w',
			compta: 'n',
			materiel: 'w',
			equipe: 'w',
			partenaires: 'r',
			communication: 'c',
			admin: 'n'
		}
	},
	accueil: {
		label: 'Accueil',
		d: 'Encaisse et renseigne les visiteurs',
		lv: {
			adhesions: 'c',
			caisse: 'c',
			depenses: 'n',
			ventes: 'r',
			banque: 'n',
			budget: 'n',
			compta: 'n',
			materiel: 'r',
			equipe: 'c',
			partenaires: 'c',
			communication: 'c',
			admin: 'n'
		}
	},
	salarie: {
		label: 'Salarié·e',
		d: 'Saisit ses heures, complète l’inventaire',
		lv: {
			adhesions: 'n',
			caisse: 'n',
			depenses: 'n',
			ventes: 'n',
			banque: 'n',
			budget: 'n',
			compta: 'n',
			materiel: 'c',
			equipe: 'c',
			partenaires: 'n',
			communication: 'n',
			admin: 'n'
		}
	},
	cabinet: {
		label: 'Cabinet comptable',
		d: 'Consulte et exporte',
		lv: {
			adhesions: 'r',
			caisse: 'n',
			depenses: 'r',
			ventes: 'r',
			banque: 'r',
			budget: 'r',
			compta: 'r',
			materiel: 'n',
			equipe: 'n',
			partenaires: 'n',
			communication: 'n',
			admin: 'n'
		}
	},
	lecture: {
		label: 'Lecture (bureau, CA)',
		d: 'Consulte tout sauf les heures',
		lv: {
			adhesions: 'r',
			caisse: 'r',
			depenses: 'r',
			ventes: 'r',
			banque: 'r',
			budget: 'r',
			compta: 'r',
			materiel: 'r',
			equipe: 'n',
			partenaires: 'r',
			communication: 'r',
			admin: 'n'
		}
	}
};

const PERSONAS = {
	tresorier: {
		profile: 'tresorier',
		name: 'Sam Martin',
		first: 'Sam',
		shortcuts: [
			['Ajouter une dépense', 'depenses', 1],
			['Créer une facture client', 'ventes'],
			['Importer un relevé', 'banque']
		],
		todo: [
			['banque', '14 opérations bancaires à traiter', 'La plus ancienne date du 3 décembre'],
			['depenses', '6 factures fournisseurs à payer', 'Dont 2 en retard'],
			['ventes', '4 factures clients à encaisser'],
			['depenses', '3 justificatifs manquants']
		]
	},
	directeur: {
		profile: 'directeur',
		name: 'Robin Lefèvre',
		first: 'Robin',
		shortcuts: [
			['Justifier les écarts de caisse', 'banque', 1],
			['Mettre à jour le reste prévu', 'budget'],
			['Voir les comptages', 'caisse']
		],
		todo: [
			['banque', '2 écarts de caisse à justifier', 'Comptages du 8 et du 12 décembre'],
			['banque', '3 sorties d’espèces à affecter'],
			['banque', '14 opérations bancaires à traiter'],
			['budget', 'Le reste prévu date de 5 semaines']
		]
	},
	accueil: {
		profile: 'accueil',
		name: 'Camille Roux',
		first: 'Camille',
		shortcuts: [
			['Encaisser une vente', 'caisse', 1],
			['Compter la caisse', 'caisse'],
			['Clôturer la journée', 'caisse']
		],
		todo: [
			['caisse', 'La journée d’hier n’est pas clôturée'],
			['caisse', 'Comptage de la caisse à faire avant de partir'],
			['equipe', 'Il manque vos heures de lundi et mardi']
		]
	},
	salarie: {
		profile: 'salarie',
		name: 'Léa Bernard',
		first: 'Léa',
		shortcuts: [
			['Saisir mes heures', 'equipe', 1],
			['Compléter l’inventaire', 'materiel']
		],
		todo: [
			['equipe', 'Semaine en cours : 21 h sur 35 h', 'Il manque jeudi'],
			['materiel', '4 fiches à compléter (numéro de série, photo)']
		]
	},
	chef: {
		profile: 'chef',
		name: 'Alex Dupont',
		first: 'Alex',
		shortcuts: [
			['Mettre à jour le reste prévu', 'budget', 1],
			['Planifier les heures', 'equipe'],
			['Voir les maintenances', 'materiel']
		],
		todo: [
			['budget', 'Le reste prévu date de 5 semaines', '2 postes dépassent le prévu'],
			['materiel', '5 maintenances à faire dans 30 jours'],
			['equipe', '2 salariés sans heures cette semaine'],
			['depenses', '1 de vos dépenses proposées est refusée']
		]
	},
	cabinet: {
		profile: 'cabinet',
		name: 'Cabinet Exemple',
		first: 'Cabinet',
		shortcuts: [
			['Télécharger les exports', 'compta', 1],
			['Consulter la banque', 'banque']
		],
		todo: [
			['compta', 'Exercice 2026 : exports disponibles'],
			['banque', 'Dernier relevé importé : 30 novembre']
		]
	},
	admin: {
		profile: 'admin',
		name: 'Dominique Petit',
		first: 'Dominique',
		shortcuts: [
			['Inviter un utilisateur', 'admin', 1],
			['Voir les sauvegardes', 'admin']
		],
		todo: [
			['admin', 'Mise à jour 0.1.19 disponible'],
			['admin', 'Dernière sauvegarde : cette nuit, réussie'],
			['banque', '14 opérations bancaires à traiter']
		]
	}
};
const levelOf = (persona, id) => PROFILES[PERSONAS[persona].profile].lv[id];
const params = new URLSearchParams(location.search);
const who = () => (PERSONAS[params.get('as')] ? params.get('as') : 'tresorier');
const keep = (href, sameApp) => {
	const u = new URL(href, location.href);
	if (params.get('as')) u.searchParams.set('as', params.get('as'));
	if (sameApp && params.get('year')) u.searchParams.set('year', params.get('year'));
	return u.pathname.split('/').pop() + u.search;
};

function mockBar(extra = '') {
	if (window.top !== window) return '';
	const opts = Object.entries(PERSONAS)
		.map(
			([k, v]) =>
				`<option value="${k}" ${k === who() ? 'selected' : ''}>${PROFILES[v.profile].label} (${v.first})</option>`
		)
		.join('');
	return `<div class="mock"><b>Maquette</b><label>Voir comme : <select onchange="const u=new URL(location.href);u.searchParams.set('as',this.value);location.href=u">${opts}</select></label>
  <a href="index.html">Accueil</a><a href="${keep('application.html?app=depenses')}">Application</a><a href="${keep('application.html?app=depenses&switcher=1')}">Sélecteur ouvert</a><a href="${keep('application.html?app=banque&tab=3&as=directeur')}">Trésorerie : espèces</a><a href="application.html?app=caisse&as=accueil">Caisse : accueil</a><a href="application.html?app=budget&as=chef">Budget : responsable</a><a href="application.html?app=materiel&as=salarie">Matériel : salariée</a><a href="application.html?app=depenses&as=tresorier&search=voile">Recherche</a><a href="application.html?app=depenses&as=tresorier&year=2025">Exercice passé</a><a href="adherents.html?as=directeur">Adhérents</a><a href="communication.html?as=directeur">Communication</a><a href="courriel.html">Message reçu</a><a href="acces.html">Accès</a><a href="mobile.html">Téléphone</a>${extra}</div>`;
}

const YEAR_APPS = ['depenses', 'ventes', 'adhesions', 'banque', 'budget', 'compta'];
const YEAR = () => +params.get('year') || 2026;
const yearBanner = (key) =>
	YEAR_APPS.includes(key) && YEAR() !== 2026
		? `<div class="note" role="status"><b>Vous consultez l’exercice ${YEAR()}, clôturé.</b> Les chiffres sont figés et les boutons d’ajout sont désactivés. <a href="${(() => {
				const u = new URL(location.href);
				u.searchParams.delete('year');
				return u.pathname.split('/').pop() + u.search;
			})()}">Revenir à l’exercice 2026</a></div>`
		: '';

function topbar(current, openSwitcher, tab) {
	const p = PERSONAS[who()],
		mine = APPS.filter((a) => levelOf(who(), a.id) !== 'n');
	const cur = current && app(current);
	const sw = `<details class="sw" ${openSwitcher ? 'open' : ''}><summary class="btn" aria-label="Applications">${ic('grid')}<span class="hide-s">Applications</span></summary>
   <div class="panel"><a class="home" href="${keep('index.html')}">${ic('home')} Accueil</a><hr><div class="grid">
   ${mine.map((a) => `<a class="tile" href="${keep(a.file)}" ${a === cur ? 'aria-current="page"' : ''}>${chip(a)}${a.name}</a>`).join('')}</div></div></details>`;
	const initials = p.name
		.split(' ')
		.map((x) => x[0])
		.join('');
	return `<header class="top"><div class="top-row">${sw}
   <a class="brand ${cur ? 'hide-s' : ''}" href="${keep('index.html')}"><span class="logo">${ic('chart')}</span><span class="${cur ? 'sr' : 'hide-s'}">Gestion associative</span></a>
   ${cur ? `<div class="appname">${chip(cur)}<span>${cur.name}</span></div>` : ''}
   <span class="spacer"></span>
   <form class="search" role="search" onsubmit="return false"><span class="sico">${ic('search')}</span>
    <input type="search" id="q" autocomplete="off" placeholder="Rechercher…" aria-label="Rechercher" value="${(params.get('search') || '').replace(/"/g, '')}">
    <kbd class="hide-s" aria-hidden="true">/</kbd><div class="panel results" id="results" hidden></div></form>
   <button type="button" class="btn show-s" id="sbtn" aria-label="Rechercher" aria-expanded="false">${ic('search')}</button>
   ${cur && YEAR_APPS.includes(cur.id) ? `<label class="yr"><span class="sr">Exercice</span><select aria-label="Exercice" onchange="const u=new URL(location.href);u.searchParams.set('year',this.value);location.href=u">${[2026, 2025].map((y) => `<option value="${y}" ${y === YEAR() ? 'selected' : ''}>Exercice ${y}${y === 2026 ? ' (en cours)' : ' (clôturé)'}</option>`).join('')}</select></label>` : ''}
   <a class="btn" href="#" aria-label="À faire">${ic('bell')}<span class="count">${p.todo.length}</span></a>
   <a class="btn hide-s" href="#" aria-label="Aide">${ic('help')}</a>
   <details class="user"><summary><span class="avatar">${initials}</span><span class="hide-s">${p.name}</span></summary>
    <div class="panel"><p><b>${p.name}</b><br><span class="muted">Association Exemple</span></p><hr><a class="home" href="#">Mon profil</a><a class="home" href="#">${ic('logout')} Se déconnecter</a></div></details>
  </div>${
		cur
			? `<nav class="tabs" aria-label="${cur.name}">${cur.tabs
					.slice(0, levelOf(who(), cur.id) === 'c' ? cur.cTabs || cur.tabs.length : undefined)
					.map(
						(t, i) =>
							`<a href="${keep(cur.tabHref ? cur.tabHref(i) : 'application.html?app=' + cur.id + '&tab=' + i, true)}" ${i === (tab ?? (+params.get('tab') || 0)) ? 'aria-current="page"' : ''}>${t}</a>`
					)
					.join('')}</nav>`
			: ''
	}</header>`;
}

/* Recherche globale : résultats d'exemple, limités aux applications auxquelles la personne a accès */
document.addEventListener('DOMContentLoaded', () => {
	const q = document.getElementById('q'),
		box = document.getElementById('results'),
		hdr = document.querySelector('.top');
	if (!q) return;
	const groups = [
		['partenaires', 'Contacts', ['Association Voile Exemple', 'Atelier Voiles Exemple']],
		['ventes', 'Factures clients', ['F-2026-014 · Association Voile Exemple · 640,00 €']],
		['depenses', 'Dépenses', ['Atelier Voiles Exemple · Voile de rechange · 1 240,00 €']],
		['materiel', 'Matériel', ['Voile d’avant n° 3', 'Voile d’avant n° 4']],
		['adhesions', 'Adhérents', ['Camille Exemple']]
	].filter(([id]) => levelOf(who(), id) !== 'n');
	const render = () => {
		const v = q.value.trim();
		box.hidden = !v;
		if (!v) return;
		const esc = v.replace(/</g, '&lt;');
		box.innerHTML = groups.length
			? groups
					.map(
						([id, t, items]) =>
							`<p class="muted" style="margin:.5rem .5rem .1rem;font-size:.8rem;font-weight:700;text-transform:uppercase">${t}</p>` +
							items
								.map(
									(i) =>
										`<a class="home" href="${keep(app(id).file)}">${chip(app(id))}<span>${i}</span></a>`
								)
								.join('')
					)
					.join('') +
				`<hr><p class="muted" style="margin:.25rem .5rem;font-size:.85rem">Résultats d’exemple pour « ${esc} », limités à vos applications.</p>`
			: '<p class="muted" style="margin:.5rem">Aucun résultat dans vos applications.</p>';
	};
	q.addEventListener('input', render);
	q.addEventListener('focus', render);
	document.addEventListener('keydown', (e) => {
		if (e.key === '/' && !/input|select|textarea/i.test(document.activeElement.tagName)) {
			e.preventDefault();
			hdr.classList.add('s-open');
			q.focus();
		}
		if (e.key === 'Escape') {
			box.hidden = true;
			hdr.querySelectorAll('details[open]').forEach((d) => (d.open = false));
		}
	});
	document.addEventListener('click', (e) => {
		if (!e.target.closest('.search')) box.hidden = true;
	});
	document.getElementById('sbtn').onclick = () => {
		const o = hdr.classList.toggle('s-open');
		document.getElementById('sbtn').setAttribute('aria-expanded', o);
		if (o) q.focus();
	};
	render();
});
