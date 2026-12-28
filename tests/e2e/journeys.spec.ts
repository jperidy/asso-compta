import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { statement } from '../fixtures/ofx';
import { ouiresaDetails, ouiresaOrders, ouiresaPayments } from '../fixtures/ouiresa';
import { clientsCsv, ordersCsv, titlesCsv } from '../fixtures/members';
import { starterCsv } from '../fixtures/starter';

test.describe.configure({ mode: 'serial' });

const password = 'end to end password';
let page: Page;

async function accessible(target: Page = page) {
	// A colour measured halfway through a transition is not one anybody reads
	await target.evaluate(() =>
		Promise.allSettled(
			document
				.getAnimations()
				.filter((animation) => animation instanceof CSSTransition)
				.map((animation) => animation.finished)
		)
	);
	const { violations } = await new AxeBuilder({ page: target })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

// Pages that only get read are checked in several tabs of the same session at once
async function inTabs(paths: string[], check: (tab: Page, path: string) => Promise<void>) {
	const queue = [...paths];
	const tabs = await Promise.all(Array.from({ length: 4 }, () => page.context().newPage()));
	await Promise.all(
		tabs.map(async (tab) => {
			for (let path = queue.shift(); path; path = queue.shift()) {
				await tab.goto(path, { waitUntil: 'networkidle' });
				await check(tab, path);
			}
			await tab.close();
		})
	);
}

const button = (name: string | RegExp, options?: { exact?: boolean }) =>
	page.getByRole('button', { name, ...options });
const field = (name: string | RegExp, options?: { exact?: boolean }) =>
	page.getByLabel(name, options);

// Long lists are searched: type, then pick
async function choose(name: string | RegExp, option: string) {
	await page.waitForLoadState('networkidle');
	if ((await field(name).evaluate((node) => node.tagName)) === 'SELECT') {
		await field(name).selectOption({ label: option });
		return;
	}
	await field(name).fill(option);
	await page.getByRole('option', { name: option, exact: true }).click();
}

test.beforeAll(async ({ browser }) => {
	page = await (await browser.newContext()).newPage();
	// The browser's own question about unsaved input must not stop a journey from moving on
	page.on('dialog', (dialog) =>
		dialog.type() === 'beforeunload' ? dialog.accept() : dialog.dismiss()
	);
	// A value typed before hydration would be wiped by it
	const goto = page.goto.bind(page);
	page.goto = async (url, options) => {
		try {
			return await goto(url, { waitUntil: 'networkidle', ...options });
		} catch (error) {
			// A task just validated may still be going back in the history: that traversal gives way
			if (!String(error).includes('ERR_ABORTED')) throw error;
			return goto(url, { waitUntil: 'networkidle', ...options });
		}
	};
	// The tests must not depend on the public geocoding service
	await page.route('https://data.geopf.fr/**', (route) =>
		route.fulfill({
			headers: { 'access-control-allow-origin': '*' },
			json: {
				features: [
					{
						properties: {
							label: '1 Quai du Port 29000 Quimper',
							name: '1 Quai du Port',
							postcode: '29000',
							city: 'Quimper'
						}
					}
				]
			}
		})
	);
});

test('installs the association', async () => {
	await page.goto('/');
	await expect(page).toHaveURL(/installation/);
	await accessible();
	await field(/^Nom de l’association/).fill('Association de démonstration');
	await field(/^Votre nom/).fill('Camille');
	await field(/^Votre adresse/).fill('camille@example.org');
	await field(/^Mot de passe/).fill(password);
	await field(/^Confirmez/).fill('something else entirely');
	await button('Créer l’association').click();
	await expect(page.getByRole('alert')).toContainText('ne sont pas identiques');
	await field(/^Mot de passe/).fill(password);
	await field(/^Confirmez/).fill(password);
	await button('Créer l’association').click();
	await expect(page).toHaveURL(/bienvenue/);
});

test('asks search engines to stay away', async () => {
	const response = await page.request.get('/connexion');
	expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
	expect(await response.text()).toContain('<meta name="robots" content="noindex, nofollow"');
});

test('can be added to the home screen of a phone, signed in or not', async () => {
	const manifest = await page.request.get('/manifest.webmanifest');
	expect(manifest.headers()['content-type']).toContain('application/manifest+json');
	for (const { src } of (await manifest.json()).icons) {
		expect((await page.request.get(src)).headers()['content-type']).toBe('image/png');
	}
});

test('walks through the mandatory setup', async () => {
	await page.goto('/depenses');
	await expect(page).toHaveURL(/bienvenue/);
	await accessible();
	await field(/^Adresse\s\(/).pressSequentially('1 quai');
	await expect(
		page.getByRole('listbox', { name: 'Adresses proposées' }).getByRole('option')
	).toHaveCount(1);
	await accessible();
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(field(/^Code postal/)).toHaveValue('29000');
	await expect(field(/^Ville/)).toHaveValue('Quimper');
	await field(/^Adresse e-mail/).fill('contact@example.org');
	await button('Enregistrer et continuer').click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Devis et factures');
	await accessible();
	await button('Enregistrer et continuer').click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Logo');
	await accessible();
	await field(/^Nouveau logo/).setInputFiles({
		name: 'logo.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	});
	await expect(page.getByText('logo.png')).toBeVisible();
	await button('Enregistrer et continuer').click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('E-mail');
	await accessible();
	await page.getByRole('link', { name: 'Passer cette étape' }).click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Numérotation');
	await page.getByRole('link', { name: 'Passer cette étape' }).click();
	await button('Accéder à l’application').click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil');
	await accessible();
});

test('records a bill to pay, then pays it', async () => {
	await page.goto('/depenses/nouvelle');
	await accessible();
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Station du port');
	await field(/^Objet de la dépense/).fill('Essence');
	await field(/^Montant total/).fill('125,40');
	await page.getByText('M’aider à choisir la catégorie').click();
	await field(/^Décrivez l’achat/).fill('essence du bateau');
	const category = field(/^Catégorie\s\(obligatoire\)/);
	await button(/Carburant/).click();
	await expect(category).toHaveValue('Carburant');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Assurances');
	await button(/Carburant/).click();
	await expect(category).toHaveValue('Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	const waiting = page.getByRole('link', { name: /^À faire/ });
	await expect(waiting).toContainText('1');
	await accessible();

	await page.goto('/');
	await expect(
		page.getByRole('heading', { name: 'Factures fournisseurs à payer (1)' })
	).toBeVisible();
	await accessible();
	await page
		.getByRole('link', { name: /Station du port - Essence/ })
		.first()
		.click();
	await expect(page.getByRole('textbox')).toHaveCount(0);
	await page.getByRole('link', { name: 'Enregistrer le paiement' }).click();
	await accessible();
	await expect(field('Montant payé')).toHaveValue(/^\d/);
	await button('Enregistrer le paiement').click();
	// The task began on the dashboard: that is where it ends, to handle the next one
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil');
	await expect(page.getByRole('status')).toContainText('Paiement enregistré');
	await expect(page.getByRole('heading', { name: /Factures fournisseurs à payer/ })).toHaveCount(0);
	// The menu follows without the page being loaded again
	await expect(waiting).not.toContainText('1');
});

test('keeps a catalogue of products', async () => {
	await page.goto('/ventes/produits');
	await accessible();
	await page.getByRole('link', { name: 'Ajouter un produit' }).click();
	await field(/^Nom du produit/).fill('Initiation voile');
	await field(/^Prix unitaire/).fill('22');
	await accessible();
	await button('Ajouter au catalogue').click();
	await expect(page.getByRole('status')).toContainText('Produit ajouté');
	// The whole row opens the record, not only the name
	await page
		.getByRole('row', { name: /Initiation voile/ })
		.getByRole('cell')
		.last()
		.click();
	await field(/^Prix unitaire/).fill('24');
	await button('Enregistrer').click();
	await expect(page.getByRole('table')).toContainText('24,00');
	await page.getByRole('link', { name: 'Initiation voile' }).click();
	await page.getByText('Supprimer le produit').first().click();
	await button(/Confirmer : supprimer le produit/i).click();
	await expect(page.getByRole('status')).toContainText('Produit supprimé');
	await page.goto('/ventes/produits/nouveau');
	await field(/^Nom du produit/).fill('Initiation voile');
	await field(/^Prix unitaire/).fill('24');
	await button('Ajouter au catalogue').click();
	await expect(page.getByRole('status')).toContainText('Produit ajouté');
});

test('turns a quote into a paid invoice', async () => {
	await page.goto('/ventes/nouveau?type=devis');
	await accessible();
	await page.getByText('Ajouter un nouveau client').click();
	await field(/^Nom du nouveau client/).fill('École des Mouettes');
	await field(/^Adresse$/).fill('1 quai');
	await page.getByRole('listbox', { name: 'Adresses proposées' }).getByRole('option').click();
	await accessible();
	await field(/^Objet\s\(obligatoire\)/).fill('Journée voile');
	const participants = field('Nombre de participants');
	await participants.pressSequentially('dsf12x');
	await expect(participants).toHaveValue('12');
	await field(/^Début de l’activité/).fill('2027-06-12');
	const preview = page.getByRole('complementary', { name: 'Aperçu du document' });
	await expect(preview).toContainText('Objet : Journée voile');
	await expect(preview).toContainText('École des Mouettes');
	await expect(preview).toContainText('29000 Quimper');
	await expect(preview).toContainText('Date de l’activité : 12/06/2027');
	await accessible();
	await button('Continuer').click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Posons les produits');
	await accessible();
	await button('Ajouter un produit du catalogue').click();
	const catalogue = page.getByRole('dialog', { name: 'Ajouter un produit du catalogue' });
	await accessible();
	await catalogue.getByRole('button', { name: 'Ajouter Initiation voile au devis' }).click();
	await expect(page.getByRole('status').first()).toContainText('ajouté au devis');
	await expect(field('Désignation').first()).toHaveValue('Initiation voile');
	await field('Quantité').first().fill('10');
	await expect(page.getByText('Total 240,00').first()).toBeVisible();
	await field('Prix unitaire (€)').first().fill('22');
	await expect(page.getByText('Total 220,00').first()).toBeVisible();
	await button('Enregistrer et continuer').click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Estimons vos coûts');
	await accessible();
	await field(/^Carburant \(/).fill('500');
	await button('Enregistrer et continuer').click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contrôlons le prix');
	await expect(page.getByText('Le montant ne couvre même pas les coûts.')).toBeVisible();
	await accessible();
	// From a step, one click reaches the quote, and the browser's back button returns to the step
	const stepUrl = page.url();
	await page.getByRole('link', { name: 'Retour au devis' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('brouillon');
	await page.goBack();
	await expect(page).toHaveURL(stepUrl);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contrôlons le prix');
	await button('Enregistrer et relire le devis').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('brouillon');
	await accessible();
	await button('Valider et numéroter').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/D\d{4}-0001/);

	const pdf = await page.request.get(`${page.url()}/pdf`);
	expect(pdf.headers()['content-type']).toBe('application/pdf');

	await page.getByRole('link', { name: 'Acomptes' }).click();
	await accessible();
	await field(/^Montant payé/).fill('50');
	await button('Enregistrer l’acompte').click();
	await expect(page.getByRole('status').first()).toContainText('Acompte enregistré');
	await expect(page.getByText('Acomptes reçus')).toBeVisible();
	await button('Transformer en facture').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Facture');
	await button('Valider et numéroter').click();
	await page.getByRole('link', { name: 'Ajouter un règlement' }).click();
	await accessible();
	await button('Enregistrer le règlement').click();
	await expect(page.getByRole('status').first()).toContainText('Règlement enregistré');
	await accessible();
});

test('deletes a quote that was never validated', async () => {
	await page.goto('/ventes/nouveau?type=devis');
	await field(/^Client/).selectOption({ label: 'École des Mouettes' });
	await field(/^Objet\s\(obligatoire\)/).fill('Devis pour essayer');
	await button('Continuer').click();
	await expect(page).toHaveURL(/\/ventes\/\d+\/preparer/);
	const id = /\/ventes\/(\d+)\//.exec(page.url())![1];
	await page.goto(`/ventes/${id}`);
	await expect(
		page.getByText('Tant qu’il n’est pas validé, vous pouvez le supprimer.')
	).toBeVisible();
	await page.getByRole('link', { name: 'Supprimer ce devis' }).click();
	await accessible();
	await button('Supprimer le devis').click();
	await expect(page.getByRole('status')).toContainText('Devis supprimé');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Devis');
	await expect(page.getByText('Devis pour essayer')).toHaveCount(0);
	const gone = await page.goto(`/ventes/${id}`);
	expect(gone?.status()).toBe(404);
});

test('moves between applications from the top bar', async () => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil');
	await expect(page.getByRole('heading', { name: 'Vos applications' })).toBeVisible();
	await accessible();
	const switcher = page.locator('summary', { hasText: 'Applications' });
	await switcher.click();
	const apps = page.getByRole('navigation', { name: 'Applications' });
	await expect(apps.getByRole('link', { name: /^Trésorerie/ })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(apps).toBeHidden();
	await switcher.click();
	await apps.getByRole('link', { name: /^Dépenses/ }).click();
	await expect(page).toHaveURL(/\/depenses$/);
	const tabs = page.getByRole('navigation', { name: 'Dépenses' });
	await expect(tabs.getByRole('link', { name: 'Factures et frais' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await accessible();
	await page.getByRole('banner').getByRole('searchbox').first().fill('zzzzzz');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Recherche');
	await expect(page.getByText('Aucun résultat.')).toBeVisible();
	await accessible();
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/');
	await expect(page.locator('summary', { hasText: 'Applications' })).toBeVisible();
	await accessible();
	await page.setViewportSize({ width: 1280, height: 720 });
});

test('entrusts actions, prepares an event and places the work in the days', async () => {
	test.setTimeout(120_000);
	await page.goto('/reglages/modules');
	await page.getByRole('checkbox', { name: /Actions et projets/ }).check();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toBeVisible();

	await page.goto('/actions/personnes/nouvelle');
	await accessible();
	await field(/^Prénom et nom/).fill('Noa Farigol');
	await button('Ajouter').click();
	await expect(page.getByRole('status')).toContainText('Noa Farigol');

	await page.goto('/actions/nouvelle');
	await accessible();
	await field(/^Ce qu’il faut faire/).fill('Baliser le chenal');
	await field(/^Durée estimée/).fill('3 h');
	await button('Créer l’action').click();
	await expect(page.getByRole('status').first()).toBeVisible();

	// Nobody has it, and it has no date: the day it is put on gives both
	await page.goto('/actions/planning?tous=1&liste=sans-date');
	await accessible();
	await page.getByRole('link', { name: 'Placer : Baliser le chenal' }).click();
	await page
		.getByRole('button', { name: /^Placer ici : Noa Farigol/ })
		.last()
		.click();
	await expect(page.getByRole('status').first()).toContainText(
		'Confiée à Noa Farigol, 3 h placées'
	);
	await accessible();
	await page.setViewportSize({ width: 320, height: 700 });
	await expect(page.getByRole('link', { name: /Baliser le chenal/ }).first()).toBeVisible();
	const wide = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(wide).toBeLessThanOrEqual(0);
	await page.setViewportSize({ width: 1500, height: 900 });

	// Followed for someone without an account: apart from one's own agenda
	const planning = page.url();
	await page.goto('/actions');
	await expect(page.getByRole('link', { name: 'Baliser le chenal' })).toHaveCount(0);
	await page.goto('/actions/pilotage');
	await page.getByRole('link', { name: 'Personnes sans compte' }).click();
	await expect(page.getByRole('link', { name: 'Baliser le chenal', exact: true })).toBeVisible();
	await accessible();
	await page.goto(planning);

	// Dropped on the list, the work leaves its day
	await page.reload({ waitUntil: 'networkidle' });
	const placed = page.locator('[data-cell] [data-drag]');
	await placed.scrollIntoViewIfNeeded();
	const from = (await placed.boundingBox())!;
	const tray = (await page.locator('[data-tray]').boundingBox())!;
	await page.mouse.move(from.x + 12, from.y + 8);
	await page.mouse.down();
	await page.mouse.move(from.x - 20, from.y + 20, { steps: 4 });
	await page.mouse.move(tray.x + 60, Math.max(tray.y + 60, 250), { steps: 8 });
	await page.mouse.up();
	await expect(page.getByRole('status').first()).toContainText('remis dans « À placer »');
	await expect(placed).toHaveCount(0);
	await page.setViewportSize({ width: 1280, height: 720 });

	// Started then put off: late, for the time left only. Every day, the next one follows
	await page.goto('/actions/nouvelle');
	await field(/^Ce qu’il faut faire/).fill('Relever le courrier');
	await field(/^Durée estimée/).fill('30 min');
	await field('Échéance').fill(new Date().toISOString().slice(0, 10));
	await field('Répétition').selectOption('Tous les jours');
	await button('Créer l’action').click();
	await expect(page.getByRole('status').first()).toBeVisible();
	await page.goto('/actions/pilotage');
	await page.getByRole('link', { name: 'Relever le courrier' }).first().click();
	await page.getByRole('link', { name: 'Reporter l’échéance' }).click();
	await accessible();
	await page.getByRole('radio', { name: /^Oui/ }).check();
	await field(/^Temps restant/).fill('20 min');
	await button('Reporter').click();
	await expect(page.getByRole('status').first()).toContainText('reste notée en retard');
	await expect(page.getByText('20 min (30 min au départ)')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'C’est fait' }).click();
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toContainText('La suivante est prévue');

	// The last Tuesday of the month, once two others are done
	for (const title of ['Commander les bouées', 'Réserver le camion']) {
		await page.goto('/actions/nouvelle');
		await field(/^Ce qu’il faut faire/).fill(title);
		await field(/^Durée estimée/).fill('1 h');
		await button('Créer l’action').click();
		await expect(page.getByRole('status').first()).toContainText('Action créée');
	}
	await page.goto('/actions/nouvelle', { waitUntil: 'networkidle' });
	await field(/^Ce qu’il faut faire/).fill('Poser les bouées');
	await field(/^Durée estimée/).fill('2 h');
	await field('Répétition').selectOption('Toutes les semaines');
	await page.getByRole('checkbox', { name: 'Mardi' }).check();
	await page.getByRole('checkbox', { name: 'Jeudi' }).check();
	await expect(page.getByText('Tous les mardis et jeudis')).toBeVisible();
	await field('Répétition').selectOption('Tous les mois');
	await field('Quand dans le mois').selectOption('Le dernier');
	await field('Quel jour').selectOption('mardi');
	await expect(page.getByText('Tous les mois, le dernier mardi')).toBeVisible();
	await page.getByText('Matériel, dépendances').click();
	const seek = page.getByRole('searchbox', { name: 'Chercher une action à attendre' });
	await expect(page.getByRole('button', { name: 'Attendre Relever le courrier' })).toHaveCount(1);
	await seek.fill('bouees');
	await expect(page.getByRole('button', { name: /^Attendre / })).toHaveCount(1);
	await page.getByRole('button', { name: 'Attendre Commander les bouées' }).click();
	await seek.fill('camion');
	await page.getByRole('button', { name: 'Attendre Réserver le camion' }).click();
	await accessible();
	await button('Créer l’action').click();
	await expect(page.getByText('Cette action attend la fin de :')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Commander les bouées' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Réserver le camion' })).toBeVisible();
	await expect(page.getByText('Tous les mois, le dernier mardi')).toBeVisible();
	await page.getByRole('link', { name: 'Commander les bouées' }).click();
	await expect(page.getByText('Attendue par')).toBeVisible();
	await accessible();

	// The address of the messages sent before the renaming
	await page.goto('/actions/evenements/nouveau');
	await expect(page).toHaveURL(/\/actions\/projets\/nouveau$/);
	await accessible();
	await field(/^Partir de/).selectOption({ index: 1 });
	await field(/^Nom du projet/).fill('Régate du printemps');
	await field(/^Date/).fill('2027-06-12');
	await button('Créer le projet').click();
	await expect(page.getByRole('status').first()).toContainText('Projet créé avec');
	await accessible();

	await inTabs(
		['/actions', '/actions/pilotage', '/actions/agenda?mois=2027-06', '/actions/projets'].concat([
			'/actions/personnes',
			'/actions/resume',
			'/reglages/vacances',
			'/'
		]),
		async (tab) => accessible(tab)
	);

	// One nature at a time, from the chips that also explain the signs
	await page.goto('/actions/agenda?mois=2027-06', { waitUntil: 'networkidle' });
	const party = page.getByRole('link', { name: /Régate du printemps/ });
	await expect(party).toHaveCount(1);
	await page.getByRole('radio', { name: 'Maintenance' }).check();
	await expect(page).toHaveURL(/montrer=MAINTENANCE/);
	await expect(party).toHaveCount(0);
	await page.getByRole('radio', { name: 'Projet' }).check();
	await expect(party).toHaveCount(1);

	await page.goto('/actions/pilotage');
	await page.getByRole('link', { name: 'Baliser le chenal' }).first().click();
	await accessible();
	await page.getByRole('link', { name: 'Ajouter un document' }).click();
	await accessible();
	await page.getByLabel(/^Ajouter un fichier/).setInputFiles({
		name: 'trame.odt',
		mimeType: 'application/vnd.oasis.opendocument.text',
		buffer: Buffer.from('PK\x03\x04 mimetypeapplication/vnd.oasis.opendocument.text', 'latin1')
	});
	await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('Document ajouté');
	await page.goto(page.url().replace(/\/documents.*/, ''));
	const template = page.getByRole('link', { name: 'trame.odt (téléchargement)' });
	const answer = await page.request.get((await template.getAttribute('href'))!);
	expect(answer.headers()['content-disposition']).toContain('attachment');
	await accessible();
	await page.getByRole('link', { name: 'C’est fait' }).click();
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toBeVisible();

	// The rest of the journeys do without
	await page.goto('/reglages/modules');
	await page.getByRole('checkbox', { name: /Actions et projets/ }).uncheck();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toBeVisible();
});

test('edits the profile', async () => {
	await page.goto('/profil');
	await accessible();
	await field(/^Nom et prénom/).fill('Alex Martin');
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Profil enregistré');
	await expect(page.locator('summary', { hasText: 'Applications' })).toBeVisible();
	await expect(page.getByText('Alex Martin').first()).toBeVisible();
	await field(/^Adresse e-mail/).fill('nouvelle@example.org');
	await button('Enregistrer').click();
	await expect(page.getByRole('alert')).toContainText('mot de passe');
	await field('Votre mot de passe').fill(password);
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toContainText('Profil enregistré');
	await field('Mot de passe actuel').fill('wrong password here');
	await field('Mot de passe (obligatoire)', { exact: true }).fill('another long password');
	await field(/^Confirmez/).fill('another long password');
	await button('Changer le mot de passe').click();
	await expect(page.getByRole('alert')).toContainText('incorrect');
	await field('Mot de passe actuel').fill(password);
	await field('Mot de passe (obligatoire)', { exact: true }).fill('another long password');
	await field(/^Confirmez/).fill('another long password');
	await button('Changer le mot de passe').click();
	await expect(page.getByRole('status')).toContainText('Mot de passe modifié');
	await field('Mot de passe actuel').fill('another long password');
	await field('Mot de passe (obligatoire)', { exact: true }).fill(password);
	await field(/^Confirmez/).fill(password);
	await button('Changer le mot de passe').click();
	await expect(page.getByRole('status')).toContainText('Mot de passe modifié');
});

test('warns before leaving a form with unsaved input', async () => {
	await page.goto('/profil');
	await field(/^Nom et prénom/).fill('Alex Dupont');
	await page.getByRole('link', { name: 'À faire' }).click();
	const warning = page.getByRole('dialog', { name: 'Modifications non enregistrées' });
	await expect(warning).toBeVisible();
	await accessible();
	await warning.getByRole('button', { name: 'Rester sur la page' }).click();
	await expect(page).toHaveURL(/\/profil/);
	await expect(field(/^Nom et prénom/)).toHaveValue('Alex Dupont');
	await page.getByRole('link', { name: 'À faire' }).click();
	await warning.getByRole('button', { name: 'Quitter sans enregistrer' }).click();
	await expect(page).toHaveURL(/\/$/);
	// Nothing typed, nothing asked
	await page.goto('/profil');
	await page.getByRole('link', { name: 'À faire' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(warning).toBeHidden();
});

test('takes over expenses from a CSV export', async () => {
	await page.goto('/reglages/import');
	await accessible();
	const csv = [
		'Numéro;Date;Montant;Tiers;Catégories;Sous-catégorie;Mode paiement;Ref. Paiement;Commentaire',
		'0;05/01/2026;-17,50;Papeterie du port;Frais;bureau;Virement;07/01/2026;F1'
	].join('\r\n');
	await field(/^Export des dépenses/).setInputFiles({
		name: 'export.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(csv)
	});
	await button('Analyser').click();
	await choose(/^Frais \/ bureau/, 'Fournitures administratives');
	await accessible();
	await button('Importer les dépenses').click();
	await expect(page.getByRole('status').first()).toContainText('1 dépenses reprises');
});

test('takes over sales from an outside tool', async () => {
	await page.goto('/ventes?type=factures');
	await page.getByRole('link', { name: 'Importer des ventes' }).click();
	await expect(page.getByRole('heading', { name: 'D’où viennent vos ventes ?' })).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Importer : Autre outil (format standard)' }).click();
	await accessible();
	const sales = [
		'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
		'C1;05/01/2026;Alice Martin;;Stage;1;160;706;stage;;;F1'
	].join('\r\n');
	const payments = [
		'Commande;Facture;Date;Mode;Détail;Montant;Référence',
		'C1;F1;05/01/2026;Carte bancaire;;160;'
	].join('\r\n');
	await field(/^Nom de l’outil/).fill('Billetterie');
	await field(/^Commandes/).setInputFiles({
		name: 'commandes.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(sales)
	});
	await field(/^Paiements/).setInputFiles({
		name: 'paiements.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(payments)
	});
	await button('Analyser').click();
	await expect(page.getByText('1 commandes pour')).toBeVisible();
	await accessible();
	await button('Importer les ventes').click();
	await expect(page.getByRole('status').first()).toContainText('1 ventes reprises');
	await page.goto('/ventes?type=factures&q=C1');
	await page.getByRole('link', { name: 'F1', exact: true }).click();
	await page.getByRole('link', { name: 'Reclasser les lignes' }).click();
	await accessible();
	await field('Compte de produits').fill('707');
	await page.getByRole('option', { name: /^707 / }).first().click();
	await button('Enregistrer le classement').click();
	await expect(page.getByRole('status').first()).toContainText('Classement enregistré');
	await page.getByRole('link', { name: 'F1', exact: true }).click();
	await expect(page.getByText('Modifié ici')).toBeVisible();
	await page.getByRole('link', { name: 'C1', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Vente reprise de Billetterie' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Télécharger le PDF' })).toBeHidden();
	await accessible();
});

test('takes over sales with the OuiRésa connector', async () => {
	await page.goto('/ventes/import?outil=ouiresa');
	await expect(field(/^Commandes/)).toBeHidden();
	const csv = (name: string, content: string) => ({
		name,
		mimeType: 'text/csv',
		buffer: Buffer.from(content)
	});
	await field('OuiRésa : export des commandes').setInputFiles(csv('commandes.csv', ouiresaOrders));
	await field('OuiRésa : produits vendus détails').setInputFiles(
		csv('produits.csv', ouiresaDetails)
	);
	await field('OuiRésa : journal des paiements').setInputFiles(
		csv('paiements.csv', ouiresaPayments)
	);
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/ventes/import?/analyse**', async (route) => {
		await held;
		await route.continue();
	});
	await button('Analyser').click();
	await expect(button('Analyser')).toHaveAttribute('data-busy', '');
	await expect(button('Analyser')).toHaveAttribute('aria-disabled', 'true');
	await accessible();
	release();
	await expect(page.getByText('2 commandes pour')).toBeVisible();
	await expect(button('Analyser')).not.toHaveAttribute('data-busy', '');
	await page.unroute('**/ventes/import?/analyse**');
	for (const code of ['70615000', '70670000', '70620000']) {
		await choose(new RegExp(`^${code}`), '706 Ventes de prestations de services');
	}
	await accessible();
	await button('Importer les ventes').click();
	await expect(page.getByRole('status').first()).toContainText('2 ventes reprises');
});

test('reports revenue, matching, cut-off and modules', async () => {
	for (const path of [
		'/ventes/chiffre-affaires',
		'/banque/encaissements',
		'/exports/regularisations',
		'/reglages/modules'
	]) {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await accessible();
	}
	await field('Banque').uncheck();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('enregistr');
	const hidden = await page.goto('/banque/encaissements');
	expect(hidden?.status()).toBe(404);
	await page.goto('/reglages/modules');
	await field('Banque').check();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('enregistr');
	const back = await page.goto('/banque/encaissements');
	expect(back?.status()).toBe(200);
});

test('imports a bank statement and books what has no invoice', async () => {
	await page.goto('/banque');
	await accessible();
	await page.getByRole('link', { name: 'Importer un relevé' }).click();
	await accessible();
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				balance: '1500.00',
				lines: [
					['A', '20270302', '-12.50', 'FRAIS TENUE DE COMPTE'],
					['B', '20270315', '250.00', 'REMISE CB 123'],
					['C', '20270320', '-12.50', 'FRAIS TENUE DE COMPTE']
				]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('3 opération(s) importée(s)');
	await button('Fermer le message').click();
	await expect(button('Fermer le message')).toBeHidden();
	await accessible();
	await page
		.getByRole('link', { name: /^À traiter/ })
		.first()
		.click();
	await accessible();
	await page.getByRole('link', { name: 'FRAIS TENUE DE COMPTE' }).first().click();
	await accessible();
	await choose(/^Catégorie(?! [0-9])/, 'Dépense : Frais bancaires');
	await field(/Créer ensuite une règle/).check();
	await button('Classer l’opération').click();
	await expect(page.getByRole('status').filter({ hasText: 'Opération classée' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Opérations concernées' })).toBeVisible();
	await accessible();
	await button('Enregistrer la règle et modifier les opérations cochées').click();
	await expect(page.getByRole('status')).toContainText('Règle enregistrée');
	await page.goto('/banque/operations?etat=a-traiter');
	await button('Appliquer les règles (1)').click();
	await expect(page.getByRole('status')).toContainText('1 opération(s) classée(s)');
	await field('État').selectOption({ label: 'Classée' });
	await expect(page).toHaveURL(/etat=classee/);
	await expect(page.getByRole('row')).toHaveCount(3);
	await field('Libellé contient').pressSequentially('introuvable');
	await expect(page.getByText('Aucune opération ne correspond.')).toBeVisible();
	await page.goto('/banque/operations');
	const exported = page.waitForEvent('download');
	await page.getByRole('link', { name: /^Exporter ces opérations/ }).click();
	expect((await exported).suggestedFilename()).toMatch(/^operations-bancaires-.*\.csv$/);
	await page.goto('/banque/regles');
	await accessible();
	await page.getByRole('row').nth(1).getByRole('link').click();
	await expect(page).toHaveURL(/regles\/edition\?regle=/);
	await expect(page.getByRole('heading', { name: /^Modifier la règle/ })).toBeVisible();
	await accessible();
});

test('follows a budget from starter files', async () => {
	await page.goto('/reglages/import');
	await accessible();
	await field(/^Fichiers de reprise/).setInputFiles(
		Object.entries(starterCsv).map(([name, content]) => ({
			name: `${name}.csv`,
			mimeType: 'text/csv',
			buffer: Buffer.from(content)
		}))
	);
	await button('Reprendre ces fichiers').click();
	await expect(page.getByRole('status')).toContainText('Reprise terminée');
	await page.goto('/budget');
	await expect(
		page.getByRole('table', { name: /Du chiffre d’affaires au résultat net/ })
	).toBeVisible();
	await accessible();
	await expect(page.getByRole('heading', { name: /Pour 100 € gagnés/ })).toBeVisible();
	await page.getByRole('heading', { name: /Pour 100 € gagnés/ }).scrollIntoViewIfNeeded();
	const bars = page.locator('[data-tip*="sur 100 €"]').first();
	await bars.hover();
	await expect(page.getByRole('tooltip')).toContainText('Ce qu’il reste');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	await page
		.getByRole('table', { name: /Du chiffre d’affaires au résultat net/ })
		.getByRole('row')
		.nth(1)
		.hover();
	await expect(page.getByRole('tooltip')).not.toContainText('\\n');
	await page.setViewportSize({ width: 320, height: 700 });
	// The chart tooltip only closes once the page has handled the resize
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
		.toBeLessThanOrEqual(320);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.getByRole('link', { name: 'Détail et saisie' }).click();
	await accessible();
	await button('Tout déplier').click();
	await accessible();
	await field(/^Budget 2027, Ventes/).fill('1234');
	await button('Enregistrer le budget').click();
	await expect(page.getByRole('status')).toContainText('Budget enregistré');
	await page.getByRole('button', { name: 'Chiffre d’affaires' }).click();
	await expect(field(/^Budget 2027, Ventes/)).toHaveValue('1234,00');
	await expect(page.getByRole('row', { name: /^Excédent brut/ })).toBeVisible();
	await expect(page.getByRole('row', { name: /^Résultat net/ })).toBeVisible();
	await page.goto('/banque');
	await accessible();
	await page.goto('/budget/financeurs');
	await page.getByRole('link', { name: 'Ajouter un financeur' }).click();
	await field(/^Nom/).fill('Mairie');
	await field(/^Mots du libellé/).fill('commune');
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Financeur enregistré');
	await accessible();
	await page.goto('/budget/natures');
	await accessible();
	await page.goto('/budget/investissements?depuis=2027');
	await accessible();
	await expect(page.getByRole('cell', { name: /Flotte Bateau/ })).toBeVisible();
});

test('takes over a past year, groups sales and compares the treasury years', async () => {
	await page.goto('/budget/historique');
	await accessible();
	await page.getByRole('link', { name: 'Reprendre une année' }).click();
	await field(/^Année/).fill('2024');
	await field(/^Fichier des comptes/).setInputFiles({
		name: 'comptes.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from('Compte;Libellé;Montant\n706;Stages de voile;900,00\n641;Salaires;600,00\n')
	});
	await accessible();
	await button('Reprendre cette année').click();
	await expect(page.getByRole('status')).toContainText('Année 2024 reprise');
	await expect(page.getByRole('row', { name: /^2024/ })).toContainText('300,00');

	await page.goto('/budget/activites?annee=2027');
	await page.getByRole('link', { name: 'Regrouper les comptes' }).click();
	await field(/^Regroupement du compte 706 ·/).fill('École de voile');
	await accessible();
	await button('Enregistrer les activités').click();
	await expect(page.getByRole('status')).toContainText('Regroupements enregistrés');
	await page.getByRole('link', { name: 'Saisir le budget 2027' }).click();
	await field('École de voile').fill('1500');
	await accessible();
	await button('Enregistrer le budget des ventes').click();
	await expect(page.getByRole('status')).toContainText('Budget enregistré');
	await accessible();

	await page.goto('/budget?annee=2027');
	await expect(
		page.getByRole('table', { name: 'Produits' }).getByRole('row', { name: /^École de voile/ })
	).toContainText('1 500,00'.replace(' ', '\u202f'));

	await page.goto('/budget');
	const correct = page.getByRole('link', { name: /corriger le reste prévu/ }).first();
	const line = (await correct.getAttribute('href'))!;
	await correct.click();
	await expect(
		page.getByRole('heading', { name: 'Comment le reste proposé est calculé' })
	).toBeVisible();
	await field('Reste prévu retenu (€)').fill('123,45');
	await field('Motif de la correction (facultatif)').fill('Assurance payée en juin');
	await accessible();
	await button('Valider').click();
	await expect(page.getByRole('status')).toContainText('Reste prévu corrigé');
	await expect(page.getByText('corrigé', { exact: true })).toBeVisible();
	await page.goto(line);
	await expect(field('Motif de la correction (facultatif)')).toHaveValue('Assurance payée en juin');
	await button('Reprendre le calcul proposé').click();
	await expect(page.getByRole('status')).toContainText('Calcul proposé rétabli');
	await expect(page.getByText('corrigé', { exact: true })).toHaveCount(0);

	// The remaining forecast: an amount opens its calculation; validating comes back to the same line
	await page.setViewportSize({ width: 1000, height: 300 });
	await page.goto('/budget/reste-prevu');
	await accessible();
	const amounts = page.getByRole('link', { name: /reste prévu retenu :/ });
	// Clicked from the page itself: the test must not scroll to reach a link under the sticky header
	const open = async () => {
		await amounts.last().scrollIntoViewIfNeeded();
		const scrolled = await page.evaluate(() => scrollY);
		await amounts.last().evaluate((link) => (link as HTMLElement).click());
		return scrolled;
	};
	const sameSpot = async (scrolled: number) =>
		expect
			.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - scrolled))
			.toBeLessThan(3);
	const scrolled = await open();
	expect(scrolled).toBeGreaterThan(0);
	await expect(
		page.getByRole('heading', { name: 'Comment le reste proposé est calculé' })
	).toBeVisible();
	await expect(page.getByRole('link', { name: /Reste prévu 20\d\d/ }).first()).toBeVisible();
	await field('Reste prévu retenu (€)').fill('99');
	await button('Valider').click();
	await expect(page.getByRole('status')).toContainText('Reste prévu corrigé');
	await expect(page).toHaveURL(/\/budget\/reste-prevu/);
	await expect(amounts.last()).toContainText('99,00');
	await sameSpot(scrolled);
	// Cancelling goes back to the same place too
	const again = await open();
	await page.getByRole('link', { name: 'Annuler' }).click();
	await expect(page).toHaveURL(/\/budget\/reste-prevu/);
	await sameSpot(again);
	await open();
	await button('Reprendre le calcul proposé').click();
	await page.setViewportSize({ width: 1280, height: 720 });

	// Without JavaScript the address carries the line, so the page still opens on it
	const plain = await (
		await page
			.context()
			.browser()!
			.newContext({
				javaScriptEnabled: false,
				storageState: await page.context().storageState(),
				baseURL: new URL(page.url()).origin,
				viewport: { width: 1000, height: 300 }
			})
	).newPage();
	await plain.goto('/budget/reste-prevu');
	await plain
		.getByRole('link', { name: /reste prévu retenu :/ })
		.last()
		.click();
	await plain.getByRole('button', { name: 'Valider' }).click();
	await expect(plain).toHaveURL(/\/budget\/reste-prevu.*#poste-\d+/);
	await plain.context().close();
	await page.goto('/budget?annee=2027');

	await page.getByRole('link', { name: 'Trésorerie prévue', exact: true }).first().click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Trésorerie');
	const table = page.getByRole('table', { name: /Solde des comptes en fin de mois/ });
	await page.getByText('Voir les soldes en tableau').click();
	await expect(table.getByRole('columnheader', { name: '2027' })).toBeVisible();
	// Every ticked year has its curve, and only those
	const curves = page.locator('path[data-year]');
	const boxes = page.locator('input[name="courbe"]');
	const drawn = await curves.count();
	await page.getByRole('checkbox', { name: '2026' }).uncheck();
	await expect(curves).toHaveCount(drawn - 1);
	await expect(table.getByRole('columnheader', { name: '2026' })).toHaveCount(0);
	for (const box of await boxes.all()) await box.check();
	await expect(curves).toHaveCount(await boxes.count());
	await page.reload({ waitUntil: 'networkidle' });
	await expect(curves).toHaveCount(await page.locator('input[name="courbe"]:checked').count());
	await accessible();
	for (const path of ['/budget/tresorerie', '/budget']) {
		await page.setViewportSize({ width: 320, height: 700 });
		await page.goto(path);
		await expect
			.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: path })
			.toBeLessThanOrEqual(320);
		await page.setViewportSize({ width: 1280, height: 720 });
	}
});

test('keeps an inventory of equipment', async () => {
	test.setTimeout(90_000);
	await page.goto('/inventaire/classement');
	await page.getByRole('link', { name: 'Nouvelle famille' }).click();
	await field(/^Nom/).fill('Dériveurs');
	await button('Enregistrer').click();
	await page.getByRole('link', { name: 'Nouveau parc dans Dériveurs' }).click();
	await field(/^Nom/).fill('Flotte école');
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Parc créé');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rattacher du matériel');
	await page.getByRole('link', { name: 'Annuler' }).click();
	await page.goto('/inventaire/classement');
	await expect(page.getByRole('link', { name: 'Flotte école', exact: true })).toBeVisible();
	await accessible();
	await page.goto('/inventaire');
	await accessible();
	await page.getByRole('link', { name: 'Ajouter du matériel' }).click();
	await field(/^Nom \(facultatif\)/).fill('Coque d’école');
	await field(/^Famille ou parc/).selectOption({ label: 'Dériveurs · Flotte école' });
	await field(/^Date d’acquisition/).fill('2026-04-01');
	await field(/^Nombre d’articles/).fill('2');
	await expect(page.getByRole('radio', { name: /^Une fiche pour chacun/ })).toBeChecked();
	await field(/^Montant/).fill('4000');
	await field(/^Durée d’amortissement/).fill('5');
	await accessible();
	await button('Créer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('2 fiches créées');
	await accessible();

	await page.getByRole('link', { name: 'Coque d’école n° 1/2' }).click();
	await expect(page.getByText('Partagée entre 2 fiches')).toBeVisible();
	const record = page.url();
	await expect(page.getByRole('textbox')).toHaveCount(0);
	await page.getByRole('link', { name: 'Ajouter au journal' }).click();
	await field(/^Ce qui s’est passé/).fill('Réparation de l’étrave');
	await field(/^Coût/).fill('80');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('Journal mis à jour');
	await expect(page).toHaveURL(record);

	await page.getByRole('link', { name: /^Modifier : Réparation/ }).click();
	await field(/^Coût/).fill('90');
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByText('90,00').first()).toBeVisible();

	await page.getByRole('link', { name: 'Modifier la fiche' }).click();
	await field(/^Emplacement/).fill('Hangar');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page).toHaveURL(record);

	await page.getByRole('link', { name: 'Gérer les documents' }).click();
	await field('Ajouter un fichier').setInputFiles({
		name: 'notice.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF-1.4')
	});
	await button('Ajouter', { exact: true }).click();
	await expect(page.getByRole('link', { name: /^notice\.pdf/ })).toBeVisible();
	await accessible();
	await page.goto(record);

	await page.getByRole('link', { name: 'Ajouter une photo' }).click();
	await accessible();
	await field(/^Photo/).setInputFiles({
		name: 'coque.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	});
	await button('Enregistrer la photo').click();
	await expect(page.getByRole('img', { name: 'Photo : Coque d’école n° 1/2' })).toBeVisible();
	await expect(page.getByRole('link', { name: /^coque\.png/ })).toHaveCount(0);
	await accessible();

	await page.getByRole('link', { name: 'Ajouter un achat' }).click();
	await field(/^Libellé/).fill('Jeu de voiles');
	await field(/^Montant/).fill('600');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('Valeur enregistrée');
	await expect(page).toHaveURL(record);
	await expect(page.getByRole('table')).toContainText('Jeu de voiles');

	await page.getByRole('link', { name: 'Partir d’une facture' }).click();
	await field('Fournisseur, mot du libellé ou montant').fill('tenue de compte');
	await expect(page).toHaveURL(/q=tenue/);
	await accessible();
	await page
		.getByRole('link', { name: /^Choisir : FRAIS/ })
		.first()
		.click();
	await expect(field(/^Montant/)).toHaveValue('12,50');
	await button('Enregistrer', { exact: true }).click();
	await expect(page).toHaveURL(record);
	await expect(page.getByRole('link', { name: /^Banque du/ })).toHaveCount(1);

	await page.getByRole('link', { name: /^Modifier : Réparation/ }).click();
	await button('Enregistrer et chercher la facture').click();
	await field('Fournisseur, mot du libellé ou montant').fill('12.50');
	await expect(page).toHaveURL(/q=12/);
	await accessible();
	await button(/^Rattacher : FRAIS/)
		.first()
		.click();
	await expect(page.getByRole('status').first()).toContainText('Facture rattachée');
	await expect(page).toHaveURL(record);
	await expect(page.getByRole('link', { name: /^Banque du/ })).toHaveCount(2);

	await page.goto('/inventaire/valeurs?annee=2026');
	await expect(page.getByRole('table')).toContainText('Jeu de voiles');
	await accessible();
	const csv = await page.request.get('/inventaire/valeurs/export?annee=2026');
	expect(await csv.text()).toContain('M-0001, M-0002');

	// An ensemble groups records, which stay records of their own
	await page.goto('/inventaire/1');
	await page.getByRole('link', { name: 'Mettre dans un ensemble' }).click();
	await accessible();
	await page.getByRole('link', { name: /^Créer un nouvel ensemble/ }).click();
	await accessible();
	await field(/^Nom de l’ensemble/).fill('Équipage complet');
	await button('Créer l’ensemble').click();
	await expect(page.getByRole('status').first()).toContainText('Ensemble créé');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Équipage complet');
	await accessible();
	await page.getByRole('link', { name: 'Créer un équipement' }).click();
	await field(/^Nom \(facultatif\)/).fill('Grand-voile');
	await button('Créer', { exact: true }).click();
	await expect(page).toHaveURL(/\/inventaire\/ensembles\/\d+$/);
	await page.getByRole('link', { name: 'Grand-voile' }).click();
	await expect(page.getByText(/Dans l’ensemble/)).toBeVisible();
	await page.getByRole('link', { name: 'Changer d’ensemble ou le retirer' }).click();
	await accessible();
	await field(/^Ensemble/).selectOption({ label: 'Aucun : ce matériel est seul' });
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('retiré');
	await page.goto('/inventaire/1');
	await page.getByRole('link', { name: 'Équipage complet', exact: true }).click();
	await page.getByRole('link', { name: 'Ajouter des équipements existants' }).click();
	await accessible();
	await page.getByRole('checkbox', { name: /^Grand-voile/ }).check();
	await button('Ajouter', { exact: true }).click();
	await expect(page.getByRole('status')).toContainText('ajoutés');
	await expect(page.getByRole('link', { name: 'Grand-voile' })).toBeVisible();
	await accessible();

	await page.goto('/inventaire/import');
	await accessible();
	await field('Fichier du matériel').setInputFiles({
		name: 'materiel.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(
			'Référence;Désignation;Famille;Parc;Ensemble;Quantité;État;Numéro de série;Emplacement;Date d’acquisition;Échéance;Observations\n' +
				'EQ-1;Radeau;Sécurité;;;1;En service;;;;01/01/2026;'
		)
	});
	await button('Importer').click();
	await expect(page.getByRole('status').first()).toContainText('1 fiche(s)');
	await page.goto('/inventaire');
	await expect(page.getByRole('link', { name: 'Radeau', exact: true })).toBeVisible();
	await accessible();
});

test('splits a lot kept on one record into one record per article', async () => {
	await page.goto('/inventaire/nouveau');
	await field(/^Nom \(facultatif\)/).fill('Gilets du lot');
	await field(/^Nombre d’articles/).fill('3');
	await page.getByRole('radio', { name: /^Une seule fiche pour le lot/ }).check();
	await field(/^Montant/).fill('300');
	await field(/^Durée d’amortissement/).fill('5');
	await button('Créer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('Fiche créée');
	await expect(page.getByText('Articles dans le lot')).toBeVisible();
	await page.getByRole('link', { name: 'Séparer en 3 fiches' }).click();
	await accessible();
	await button('Séparer en 3 fiches').click();
	await expect(page.getByRole('status').first()).toContainText('3 fiches séparées');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gilets du lot n° 1/3');
	await expect(page.getByText('Partagée entre 3 fiches')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Séparer en' })).toHaveCount(0);

	// The value is shared in equal parts, which can be adjusted as long as the total stays
	await page.getByRole('link', { name: /^Répartir/ }).click();
	await accessible();
	await field(/^Gilets du lot n° 1\/3/).fill('150');
	await field(/^Gilets du lot n° 2\/3/).fill('100');
	await field(/^Gilets du lot n° 3\/3/).fill('40');
	await button('Enregistrer la répartition').click();
	await expect(page.getByText(/10,00\s€ de moins/)).toBeVisible();
	await field(/^Gilets du lot n° 3\/3/).fill('50');
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('status').first()).toContainText('Répartition enregistrée');
	await expect(page.getByRole('cell', { name: '150,00 €' }).first()).toBeVisible();

	// A cost noted for several records is split among them, then adjusted
	await page.getByRole('link', { name: 'Ajouter au journal' }).click();
	await field(/^Ce qui s’est passé/).fill('Révision des gilets');
	await field(/^Coût/).fill('90');
	await page.getByText('Ajouter d’autres matériels (facultatif)').click();
	await page.getByRole('checkbox', { name: /Gilets du lot n° 2\/3/ }).check();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Répartir le coût');
	await field(/^Gilets du lot n° 1\/3/).fill('60');
	await field(/^Gilets du lot n° 2\/3/).fill('30');
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('status').first()).toContainText('Répartition enregistrée');
	await expect(page.getByText('60,00').first()).toBeVisible();
	await page.goto('/inventaire/materiel');
	await expect(page.getByRole('link', { name: 'Gilets du lot n° 3/3' })).toBeVisible();
	await accessible();
});

test('labels equipment with a QR code, takes a public report and handles it', async ({
	browser
}) => {
	test.setTimeout(90_000);
	await page.goto('/inventaire/1');
	await page.getByRole('link', { name: 'Ajouter au journal' }).click();
	await expect(page.getByRole('checkbox', { name: /^Coque d’école n° 1\/2/ })).toBeChecked();
	await page.locator('summary', { hasText: 'Ajouter d’autres matériels' }).click();
	await expect(page.getByRole('checkbox', { name: /^Coque d’école n° 2\/2/ })).not.toBeChecked();
	await page.getByRole('checkbox', { name: /^Coque d’école n° 2\/2/ }).check();
	await field(/^Ce qui s’est passé/).fill('Contrôle des écoutes');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('sur 2 matériels');

	await page.goto('/inventaire/1');
	await page.getByRole('link', { name: 'Étiquette QR' }).click();
	await expect(page.getByRole('img', { name: /^QR code de Coque d’école n° 1/ })).toBeVisible();
	await accessible();
	const link = (await page.getByTestId('label-link').textContent())!;
	expect(link).toMatch(/\/m\/[\w-]{8}$/);

	const visitor = await browser.newContext();
	const outside = await visitor.newPage();
	await outside.goto(link);
	await expect(outside.getByRole('heading', { name: 'Coque d’école n° 1/2' })).toBeVisible();
	await expect(outside.getByText('Dériveurs')).toBeVisible();
	await expect(outside.getByText('Hangar')).toHaveCount(0);
	await accessible(outside);
	await outside.getByLabel(/^Ce que vous avez remarqué/).fill('Goupille de safran à changer');
	await outside.getByLabel(/^Votre nom/).fill('Sam');
	await outside.getByRole('button', { name: 'Envoyer le signalement' }).click();
	await expect(outside.getByRole('status').first()).toContainText('l’équipe est prévenue');
	await outside.goto('/inventaire/1');
	await expect(outside).toHaveURL(/\/connexion/);
	await visitor.close();

	await page.goto('/');
	await expect(page.getByRole('link', { name: /Matériel/ }).first()).toContainText('à traiter');
	await page.goto('/inventaire/1');
	await expect(page.getByText('Goupille de safran à changer')).toBeVisible();
	await page.goto('/inventaire/signalements');
	await accessible();
	await page.getByRole('link', { name: /^Planifier une maintenance/ }).click();
	await expect(field(/^Ce qu’il faudra faire/)).toHaveValue('Goupille de safran à changer');
	await field(/^Date prévue/).fill('2099-01-01');
	await button('Planifier').click();
	await expect(page).toHaveURL(/\/inventaire\/signalements/);
	await page.goto('/inventaire/signalements');
	await expect(page.getByText('Aucun signalement en attente')).toBeVisible();
});

test('offers to put existing equipment in a fleet', async () => {
	await page.goto('/inventaire');
	await page.getByRole('link', { name: 'Flotte école' }).click();
	await page.getByRole('link', { name: 'Rattacher du matériel existant' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rattacher du matériel');
	await expect(page.getByText('Matériel à ranger dans Dériveurs · Flotte école')).toBeVisible();
	await accessible();
	await button('Rattacher').click();
	await expect(page.getByRole('alert')).toContainText('au moins une fiche');
	await page.getByRole('link', { name: 'Annuler' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Flotte école');
});

test('hands the inventory to the accountant, matched with their register', async () => {
	await page.goto('/inventaire/valeurs');
	await accessible();
	const download = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Export pour le cabinet' }).click();
	expect((await download).suggestedFilename()).toMatch(
		/^inventaire-des-immobilisations-\d{4}\.xlsx$/
	);

	await page.getByRole('link', { name: 'Rapprocher avec le cabinet' }).click();
	await accessible();
	await field(/^Fichier du cabinet/).setInputFiles({
		name: 'cabinet.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(
			[
				'Numéro;Compte;Libellé;Date;Valeur',
				'445001;21500000;Une ancienne coque;01/05/1989;914,00'
			].join('\r\n')
		)
	});
	await field(/^Référence du cabinet/).fill('A');
	await field(/^Compte/).fill('B');
	await field(/^Libellé/).fill('C');
	await field(/^Date d’acquisition/).fill('D');
	await field(/^Valeur d’origine/).fill('E');
	await button('Lire le fichier').click();
	await expect(page.getByRole('heading', { name: 'Vérifiez les correspondances' })).toBeVisible();
	await accessible();
	await button('Enregistrer le rapprochement').click();
	await expect(page.getByRole('status')).toContainText('1 ligne(s) du cabinet enregistrée(s)');
});

test('ticks a whole park for a maintenance', async () => {
	await page.goto('/inventaire/maintenances/nouvelle');
	await expect(page.getByText('Aucun matériel coché')).toBeVisible();
	await choose(/^Cocher d’un coup/, 'Parc : Flotte école');
	await expect(page.getByText('3 matériels cochés')).toBeVisible();
	await expect(page.getByRole('checkbox', { name: /^Coque d’école n° 1/ })).toBeChecked();
	await accessible();
	await button('Tout décocher').click();
	await expect(page.getByText('Aucun matériel coché')).toBeVisible();
});

test('plans a maintenance, is reminded of it, then notes it done', async () => {
	await page.goto('/inventaire');
	await page.getByRole('link', { name: 'Flotte école' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Flotte école');
	await accessible();
	await page.getByRole('link', { name: 'Planifier une maintenance' }).click();
	await field(/^Ce qu’il faudra faire/).fill('Révision des coques');
	await field(/^Date prévue/).fill(new Date().toLocaleDateString('sv'));
	await expect(page.getByRole('checkbox', { name: /^Coque d’école n° 1/ })).toBeChecked();
	// Every record of the park is ticked, the sail too: this revision is for the hulls
	await page.getByRole('checkbox', { name: /^Grand-voile/ }).uncheck();
	await accessible();
	await button('Planifier', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('planifiée sur 2 matériels');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Flotte école');

	await page.goto('/');
	await expect(page.getByText('Révision des coques')).toBeVisible();
	await page.getByRole('link', { name: /^Matériel Inventaire/ }).click();
	await page
		.getByRole('banner')
		.getByRole('link', { name: /^Maintenances/ })
		.click();
	await accessible();
	await page.getByText('2 matériels concernés').click();
	await page.getByRole('link', { name: /^Fait : Révision des coques, Coque d’école n° 1/ }).click();
	await field(/^Coût/).fill('45');
	await page.getByRole('checkbox', { name: /^Faite aussi/ }).check();
	await accessible();
	await button('C’est fait', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('faite sur 2 matériels');
	await expect(page.getByText('Révision des coques')).toHaveCount(0);

	await page.goto('/');
	await page.goto('/inventaire/materiel?q=coque');
	await page.getByRole('link', { name: 'Coque d’école n° 2/2' }).click();
	await expect(page.getByText('Révision des coques')).toBeVisible();
	await accessible();

	await page.setViewportSize({ width: 320, height: 700 });
	for (const path of [
		'/inventaire',
		'/inventaire/materiel',
		'/inventaire/groupe/c1',
		'/inventaire/maintenances',
		'/inventaire/maintenances/nouvelle',
		'/inventaire/1'
	]) {
		await page.goto(path);
		expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
	}
	await page.setViewportSize({ width: 1280, height: 720 });
});

test('pays an expense in two parts from the bank', async () => {
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Chantier naval');
	await field(/^Objet de la dépense/).fill('Voile neuve');
	await field(/^Montant total/).fill('100');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	const record = page.url();

	await page.goto('/banque/importer');
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve-voile.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				balance: '1400.00',
				start: '20270401',
				end: '20270430',
				lines: [
					['P1', '20270410', '-40.00', 'CARTE CHANTIER NAVAL'],
					['P2', '20270412', '-60.00', 'VIR CHANTIER NAVAL']
				]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('2 opération(s) importée(s)');

	await page.goto(`${record}/banque`);
	await accessible();
	await button(/^Rapprocher en paiement partiel l’opération du .*CARTE CHANTIER NAVAL/).click();
	await expect(page.getByText('Payée en partie')).toBeVisible();
	await expect(page.getByText(/il reste 60,00/)).toBeVisible();
	await accessible();

	await page.goto(`${record}/banque`);
	await expect(page.getByText(/Reste à rapprocher/)).toBeVisible();
	await button(/^Rapprocher l’opération du .*VIR CHANTIER NAVAL/).click();
	await expect(page.getByText(/^Payée le/)).toBeVisible();
	await accessible();
});

test('keeps a cash book and counts the cash', async () => {
	await page.goto('/caisse');
	await expect(page.getByRole('heading', { level: 1, name: 'Espèces et chèques' })).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Espèces reçues' }).click();
	await page.getByRole('radio', { name: /Je ne sais pas encore/ }).check();
	await field(/^Montant reçu/).fill('20');
	await field(/^Libellé/).fill('Espèces d’un parent');
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('à rattacher');
	await expect(page.getByRole('heading', { name: 'Espèces à rattacher' })).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: /^Rattacher : Espèces d’un parent/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rattacher des espèces');
	await accessible();
	await page.getByRole('link', { name: 'Annuler' }).click();

	await page.getByRole('link', { name: 'Espèces versées' }).click();
	await accessible();
	await page.goto('/caisse/comptage');
	await accessible();
	await field(/^Montant compté/).fill('0');
	await button('Enregistrer le comptage').click();
	await expect(page.getByRole('status')).toContainText('un écart a été enregistré');
	await field(/^Explication de l’écart/).fill('Monnaie rendue en trop à la buvette');
	await accessible();
	await button('Enregistrer l’explication').click();
	await expect(page.getByRole('heading', { name: 'Écarts de caisse à justifier' })).toHaveCount(0);
	await expect(page.getByText('Dernier comptage')).toBeVisible();
});

test('keeps agreements with their documents and payments', async () => {
	await page.goto('/conventions');
	await expect(page.getByRole('heading', { level: 1, name: 'Conventions' })).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Ajouter une convention' }).click();
	await field(/^Titre de la convention/).fill('Subvention de fonctionnement 2027');
	await field(/^Numéro ou référence/).fill('CONV-2027-12');
	await field(/^Montant prévu/).fill('3000');
	await field(/^Date de signature/).fill('2027-01-10');
	await field(/^Début d’application/).fill('2027-01-01');
	await field(/^Fin d’application/).fill('2027-12-31');
	await accessible();
	await button('Enregistrer la convention').click();
	await expect(page.getByRole('status')).toContainText('Convention enregistrée');
	await expect(page.getByRole('textbox')).toHaveCount(0);
	await accessible();
	const record = page.url();

	await page.getByRole('link', { name: 'Gérer les documents' }).click();
	await field('Ajouter un fichier').setInputFiles({
		name: 'convention.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF-1.4')
	});
	await button('Ajouter', { exact: true }).click();
	await expect(page.getByRole('link', { name: /^convention\.pdf/ })).toBeVisible();
	await accessible();
	await page.goto(record);

	await page.getByRole('link', { name: 'Gérer l’échéancier' }).click();
	await field(/^Date prévue/).fill('2027-03-01');
	await field(/^Montant/).fill('1500');
	await field(/^Précision/).fill('Acompte');
	await button('Ajouter au calendrier').click();
	await expect(page.getByText('Acompte')).toBeVisible();
	await accessible();
	await page.goto(record);

	await page.getByRole('link', { name: 'Rattacher une opération' }).click();
	await accessible();
	await page.goto(record);
	await page.getByRole('link', { name: 'Solder la convention' }).click();
	await accessible();
	await button('Solder la convention').click();
	await expect(page.getByRole('status')).toContainText('Convention soldée');
	await expect(page.getByText('Soldée', { exact: true }).first()).toBeVisible();
	await page.getByRole('link', { name: 'Rouvrir la convention' }).click();
	await button('Rouvrir la convention').click();
	await expect(page.getByRole('status')).toContainText('Convention rouverte');
	await page.getByRole('link', { name: 'Modifier la convention' }).click();
	await accessible();
	await page.goto('/conventions');
	await expect(page.getByRole('link', { name: 'Subvention de fonctionnement 2027' })).toBeVisible();
	await field('Rechercher').fill('introuvable');
	await expect(page.getByText('Aucune convention ne correspond.')).toBeVisible();
});

test('exports for the accountant and backs up', async () => {
	await page.goto('/exports');
	await expect(page.getByText('Aucun export de cet exercice')).toBeVisible();
	await accessible();
	const download = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Télécharger l’archive complète' }).click();
	expect((await download).suggestedFilename()).toMatch(/\.zip$/);
	await page.goto('/exports');
	await expect(page.getByRole('status').filter({ hasText: 'Dernier export' })).toContainText(
		'rien n’a changé depuis'
	);
	await page.goto('/reglages/sauvegardes');
	await button('Sauvegarder maintenant').click();
	await expect(
		page.getByRole('link', { name: /^Télécharger la sauvegarde du/ }).first()
	).toBeVisible();
	await accessible();
});

test('is accessible on the remaining pages', async () => {
	// Many pages, each waited for
	test.setTimeout(240_000);
	await inTabs(
		[
			'/depenses',
			'/depenses/brouillons',
			'/banque/virements',
			'/operations/recus',
			'/operations/cotisations',
			'/operations/cotisations/nouvelle',
			'/caisse/cheques',
			'/budget/hypotheses/calculs',
			'/budget/hypotheses/calculs/nouveau',
			'/ventes?type=devis',
			'/ventes?type=factures',
			'/ventes/produits',
			'/profil',
			'/operations',
			'/repertoire',
			'/repertoire/nouveau',
			'/repertoire/doublons',
			'/contacts/1',
			'/contacts/1/modifier',
			'/depenses/1',
			'/depenses/1/modifier',
			'/depenses/1/paiement',
			'/depenses/1/banque',
			'/depenses/1/justificatifs',
			'/ventes/1',
			'/ventes/1/fichiers',
			'/ventes/1/prix',
			'/operations/recette',
			'/operations/mouvement',
			'/caisse/entree',
			'/caisse/sortie',
			'/banque/importer',
			'/banque/comptes',
			'/budget/postes/nouveau',
			'/budget/investissements/nouveau',
			'/budget/financeurs',
			'/reglages',
			'/reglages/association',
			'/reglages/modules',
			'/reglages/caisse',
			'/reglages/verrouillage',
			'/reglages/axe',
			'/caisse/controles',
			'/reglages/ouverture',
			'/reglages/demarrer',
			'/emprunts',
			'/exports/interets-courus',
			'/exports/amortissements',
			'/exports/subventions',
			'/exports/subventions/nouvelle',
			'/reglages/archives',
			'/reglages/documents',
			'/reglages/prix',
			'/reglages/comptes',
			'/reglages/comptes/categories/1',
			'/reglages/comptes/sous-compte',
			'/reglages/utilisateurs',
			'/reglages/utilisateurs/1',
			'/reglages/mise-a-jour',
			'/aide',
			'/aide/commencer',
			'/aide/banque'
		],
		(tab) => accessible(tab)
	);
	await page.goto('/aide');
	await expect(page.getByText(/^Version \d+\.\d+\.\d+ de l’application/)).toBeVisible();
	await page.getByRole('link', { name: /Pour commencer/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pour commencer');
	await page.getByRole('link', { name: 'Mettre l’association en place →' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mettre l’association en place');
	await page.getByRole('link', { name: 'Modules →' }).click();
	await expect(page).toHaveURL(/\/reglages\/modules$/);
	await page.setViewportSize({ width: 320, height: 700 });
	for (const path of [
		'/',
		'/aide',
		'/aide/commencer',
		'/depenses/nouvelle',
		'/ventes/nouveau?type=devis',
		'/reglages',
		'/reglages/sauvegardes',
		'/inventaire',
		'/inventaire/nouveau',
		'/inventaire/1',
		'/inventaire/1/modifier',
		'/inventaire/1/rattacher',
		'/inventaire/ensembles/nouveau',
		'/inventaire/classement',
		'/inventaire/1/journal/nouveau',
		'/inventaire/valeurs'
	]) {
		await page.goto(path);
		await expect
			.poll(
				() =>
					page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					),
				{ message: path }
			)
			.toBeLessThanOrEqual(0);
	}
});

test('handles the bills to pay one after the other from the dashboard', async () => {
	for (const [supplier, subject] of [
		['Quai du nord', 'Cordages'],
		['Quai du sud', 'Peinture']
	]) {
		await page.goto('/depenses/nouvelle');
		await page.getByText('Ajouter un nouveau fournisseur').click();
		await field(/^Nom du nouveau fournisseur/).fill(supplier!);
		await field(/^Objet de la dépense/).fill(subject!);
		await field(/^Montant total/).fill('40');
		await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
		await field('Non, elle reste à payer').check();
		await button('Enregistrer la dépense').click();
		await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	}
	await page.goto('/');
	await expect(
		page.getByRole('heading', { name: /Factures fournisseurs à payer \(2\)/ })
	).toBeVisible();
	await page.getByRole('link', { name: 'Tout traiter à la suite' }).first().click();
	const banner = page.getByRole('complementary', { name: 'Traitement à la suite' });
	await expect(banner).toContainText('2 dossiers restants');
	await accessible();
	// Stopping the queue leads back to the dashboard it started from, and it can be started again
	await banner.getByRole('link', { name: 'Arrêter' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil');
	await expect(page).toHaveURL(/\/$/);
	await page.getByRole('link', { name: 'Tout traiter à la suite' }).first().click();
	await expect(banner).toContainText('2 dossiers restants');
	await page.getByRole('link', { name: 'Enregistrer le paiement' }).click();
	await button('Enregistrer le paiement').click();
	await expect(banner).toContainText('dernier dossier');
	await expect(banner.getByRole('link', { name: 'Passer à un autre' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Enregistrer le paiement' }).click();
	await button('Enregistrer le paiement').click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil');
	await expect(page.getByRole('status')).toContainText('Tout est traité');
});

test('locks a closed month, then unlocks it with a reason', async () => {
	await page.goto('/reglages/verrouillage');
	await expect(
		page.getByRole('heading', { level: 1, name: 'Verrouillage des périodes' })
	).toBeVisible();
	await expect(page.getByText('Aucun verrou')).toBeVisible();
	await accessible();
	const now = new Date();
	const lastMonthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 0));
	const label = lastMonthEnd.toISOString().slice(0, 10).split('-').reverse().join('/');
	await choose(/^Verrouiller jusqu’à la fin du mois du/, label);
	await button('Verrouiller').click();
	await expect(page.getByRole('status')).toContainText('Période verrouillée');
	await expect(page.getByText(`Verrouillé jusqu’au ${label}`)).toBeVisible();
	await accessible();
	await field(/^Motif/).fill('Facture oubliée');
	await button('Retirer le verrou').click();
	await expect(page.getByText('Aucun verrou', { exact: true })).toBeVisible();
	await expect(page.getByText(/: Facture oubliée$/)).toBeVisible();
});

test('copies the old years into read-only archives and searches them', async () => {
	await page.goto('/reglages/archives');
	await accessible();
	await field(/^Copier ce qui précède le/).fill('2999-12-31');
	await button('Copier dans les archives').click();
	await expect(page.getByRole('status')).toContainText('copiés');
	await page.goto('/archives');
	await expect(page.getByRole('heading', { level: 1, name: 'Archives' })).toBeVisible();
	await accessible();
	await field(/^Rechercher/).fill('zzz-introuvable');
	await expect(page.getByText('Aucun enregistrement ne correspond.')).toBeVisible();
});

test('splits a bill over several categories with an analysis axis', async () => {
	await page.goto('/reglages/axe');
	await accessible();
	await field(/^Nom de l’axe/).fill('Activité');
	await button('Enregistrer le nom').click();
	await expect(page.getByRole('status')).toContainText('Axe enregistré');
	await field(/^Nouvelle valeur/).fill('Voile scolaire');
	await button('Ajouter la valeur').click();
	await expect(page.getByRole('status')).toContainText('Valeur ajoutée');
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Comptoir marin');
	await field(/^Objet de la dépense/).fill('Commande mixte');
	await field(/^Montant total/).fill('100');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await page.getByRole('link', { name: 'Découper', exact: true }).click();
	await accessible();
	await field('Montant (€)').first().fill('60');
	await field('Libellé').nth(1).fill('Peinture');
	await field('Montant (€)').nth(1).fill('30');
	await field(/^Catégorie$/)
		.nth(1)
		.fill('Carburant');
	await page.getByRole('option', { name: 'Carburant', exact: true }).click();
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('alert')).toContainText('Il reste');
	await field('Montant (€)').nth(1).fill('40');
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('status')).toContainText('Répartition enregistrée');
	await expect(page.getByText('Peinture', { exact: true })).toBeVisible();
	await accessible();
	await page.goto('/exports/axe');
	await expect(
		page.getByRole('heading', { level: 1, name: 'Résultat par Activité' })
	).toBeVisible();
	await expect(page.getByRole('row', { name: /Sans axe/ })).toBeVisible();
	await accessible();
});

test('offers the analysis axis on each line of a sale', async () => {
	await page.goto('/ventes/nouveau?type=factures');
	await expect(page.getByRole('combobox', { name: /^Activité/ })).toHaveCount(3);
	await page
		.getByRole('combobox', { name: /^Activité/ })
		.first()
		.selectOption({ label: 'Voile scolaire' });
	await accessible();
});

test('sets the delay before a cash alert and reads the cash controls', async () => {
	await page.goto('/reglages/caisse');
	await field(/^Nombre de jours/).fill('5');
	await button('Enregistrer le délai').click();
	await expect(page.getByRole('status')).toContainText('Délai enregistré');
	await page.goto('/caisse/controles');
	await expect(
		page.getByRole('heading', { level: 1, name: 'Contrôles de la caisse' })
	).toBeVisible();
	await expect(page.getByText('Au-delà de 5 jours')).toBeVisible();
});

test('shows what stands in the way of closing the year', async () => {
	await page.goto('/exports');
	await page.getByRole('link', { name: 'Préparer la clôture' }).click();
	await expect(page.getByRole('heading', { level: 1, name: /^Clôturer l’exercice/ })).toBeVisible();
	await expect(page.getByText('Tous les mois sont verrouillés', { exact: true })).toBeVisible();
	await expect(button('Clôturer l’exercice')).toBeDisabled();
	await accessible();
	await page.getByRole('link', { name: /^Traiter : Le cabinet a validé/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Validation du cabinet');
	await accessible();
	await field(/^Validé par/).fill('Cabinet Exemple');
	await button('Enregistrer la validation').click();
	await expect(page.getByRole('status').first()).toContainText('Validation du cabinet enregistrée');
	await expect(page.getByText('Validé par Cabinet Exemple')).toBeVisible();
});

test('lets a volunteer waive an expense claim as a gift', async () => {
	await page.goto('/depenses/nouvelle');
	await field(/Une note de frais/).check();
	await field(/^Personne à rembourser/).fill('Camille Test');
	await field(/^Objet de la dépense/).fill('Colle et pinceaux');
	await field(/^Montant total/).fill('25');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await page.getByRole('link', { name: 'Abandonner le remboursement' }).click();
	await accessible();
	await button('Enregistrer l’abandon de frais').click();
	await expect(page.getByRole('status')).toContainText('Abandon de frais enregistré');
	await expect(page.getByText('Abandon de frais -')).toBeVisible();
});

test('enters the opening balances once', async () => {
	await page.goto('/reglages/ouverture');
	await field(/^Banque \(compte 512\)/).fill('1000');
	await field(/^Fournisseurs à payer/).fill('250');
	await button('Enregistrer les soldes d’ouverture').click();
	await expect(page.getByRole('status')).toContainText('Soldes d’ouverture enregistrés');
	await expect(page.getByText('Les soldes d’ouverture sont saisis')).toBeVisible();
	await accessible();
});

test('types a miscellaneous entry, then cancels it', async () => {
	await page.goto('/exports/od');
	await accessible();
	await page.getByRole('link', { name: 'Saisir une écriture' }).click();
	await page.getByRole('link', { name: 'Charge payée d’avance' }).click();
	await expect(field(/^Compte$/).first()).toHaveValue('486');
	await accessible();
	await field(/^Crédit/)
		.nth(1)
		.fill('80');
	await field(/^Compte$/)
		.nth(1)
		.fill('616');
	await field(/^Débit/)
		.first()
		.fill('90');
	await button('Comptabiliser').click();
	await expect(page.getByRole('alert')).toContainText('pas équilibrée');
	await field(/^Débit/)
		.first()
		.fill('80');
	await button('Comptabiliser').click();
	await expect(page.getByRole('status')).toContainText('Écriture comptabilisée');
	await expect(page.getByText('Extournée le')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Ajouter un justificatif' }).click();
	await accessible();
	await page.goBack();
	await page.getByText('Annuler l’écriture', { exact: true }).click();
	await button('Confirmer : annuler l’écriture').click();
	await expect(page.getByRole('status')).toContainText('Écriture annulée');
});

test('records the budget hypotheses and freezes a validated version', async () => {
	await page.goto('/budget/hypotheses');
	await accessible();
	await page.getByRole('link', { name: 'Ajouter une hypothèse' }).click();
	await field(/^Nom/).fill('Nombre de stagiaires');
	await field(/^Valeur/).fill('120');
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Hypothèse enregistrée');
	await expect(page.getByRole('cell', { name: 'Nombre de stagiaires', exact: true })).toBeVisible();
	const next = new Date().getFullYear() + 1;
	await page.goto(`/budget/hypotheses?annee=${next}`);
	await accessible();
	await expect(page.getByRole('heading', { name: `Hypothèses ${next}` })).toBeVisible();
	await button(`Reprendre les hypothèses de ${next - 1}`).click();
	await expect(page.getByRole('status')).toContainText('reprise');
	await expect(page.getByRole('cell', { name: 'Nombre de stagiaires', exact: true })).toBeVisible();
	await page.goto('/budget/versions');
	await accessible();
	await page.getByRole('link', { name: 'Valider le budget' }).click();
	await accessible();
	await field(/^Année du budget/).fill('1999');
	await field(/^Nom de la version/).fill('Budget initial');
	await button('Valider le budget').click();
	await expect(page.getByRole('alert')).toContainText('vide');
});

test('records a loan with its schedule', async () => {
	await page.goto('/emprunts');
	await page.getByRole('link', { name: 'Ajouter un emprunt' }).click();
	// On a slow computer the link loads a whole page, which wipes what is typed before it is ready
	await page.waitForLoadState('networkidle');
	await accessible();
	await field(/^Nom de l’emprunt/).fill('Prêt du bateau');
	await field(/^Capital emprunté/).fill('10000');
	await field(/^Date du contrat/).fill('2026-01-15');
	await page.getByText('Ajouter un nouveau prêteur').click();
	await field(/^Nom du nouveau prêteur/).fill('Banque des Rives');
	await button('Enregistrer l’emprunt').click();
	await expect(page.getByRole('status').filter({ hasText: 'Emprunt enregistré' })).toBeVisible();
	await page.getByRole('link', { name: 'Banque des Rives' }).click();
	await expect(page.getByText('Rôles')).toBeVisible();
	await expect(page.getByText('Fournisseur, Prêteur')).toBeVisible();
	await accessible();
	await page.goBack();
	await page.getByRole('link', { name: 'Gérer les échéances' }).click();
	await field(/^Date de l’échéance/).fill('2027-01-15');
	await field(/^Capital remboursé/).fill('500');
	await field(/^Intérêts/).fill('40');
	await button('Ajouter l’échéance').click();
	await expect(page.getByRole('status')).toContainText('Échéance ajoutée');
	await accessible();

	await page.goto('/emprunts');
	await page.getByRole('link', { name: 'Ajouter un emprunt' }).click();
	await field(/^Nom de l’emprunt/).fill('Prêt en deux fois');
	await field(/^Capital emprunté/).fill('12000');
	await field(/^Date du contrat/).fill('2027-01-01');
	await field(/^Taux d’intérêt/).fill('3');
	await field(/^Durée/).fill('12');
	await field(/^Première échéance/).fill('2027-02-01');
	await button('Enregistrer l’emprunt').click();
	await expect(page.getByRole('status')).toContainText('Emprunt enregistré');
	await page.getByRole('link', { name: 'Déblocages' }).click();
	await field(/^Date du versement/).fill('2027-01-10');
	await field(/^Montant reçu/).fill('6000');
	await button('Ajouter le déblocage').click();
	await expect(page.getByRole('status')).toContainText('recalculé');
	await accessible();
	await page.getByRole('link', { name: '← Prêt en deux fois' }).click();
	await expect(page.getByText('Reste à débloquer')).toBeVisible();
	await accessible();

	await page.goto('/emprunts');
	await expect(page.getByRole('heading', { name: 'Les cinq prochaines années' })).toBeVisible();
	await accessible();
	await page.goto('/budget');
	await expect(page.getByRole('heading', { name: 'Ce que pèsent les emprunts' })).toBeVisible();
	await accessible();
});

test('keeps an expense as a draft and completes it later', async () => {
	await page.goto('/depenses/nouvelle');
	await field(/^Objet de la dépense/).fill('Peinture coque');
	await button('Garder en brouillon').click();
	await expect(page).toHaveURL(/\/depenses\/brouillons/);
	await expect(page.getByRole('cell', { name: 'Peinture coque', exact: true })).toBeVisible();
	await accessible();
	await button(/^Soumettre/).click();
	await expect(page.getByText('À approuver')).toBeVisible();
	await page.getByRole('link', { name: /^Refuser/ }).click();
	await accessible();
	await field(/^Motif du refus/).fill('Facture illisible');
	await button('Refuser la demande').click();
	await expect(page.getByText('Facture illisible')).toBeVisible();
	await button(/^Soumettre/).click();
	await page.getByRole('link', { name: /^Approuver/ }).click();
	await expect(field(/^Objet de la dépense/)).toHaveValue('Peinture coque');
	await field('Non, elle reste à payer').check();
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Peintures du port');
	await field(/^Montant total/).fill('80');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await page.goto('/depenses/brouillons');
	await expect(page.getByRole('cell', { name: 'Peinture coque', exact: true })).toHaveCount(0);
});

test('keeps the tax receipt of a gift', async () => {
	await page.goto('/operations/recette');
	await field('Montant (€)').fill('50');
	await field('Libellé').fill('Don de Mme Exemple');
	await field('Catégorie').selectOption({ label: 'Dons' });
	await field('Moyen de paiement').selectOption({ label: 'Virement' });
	await button('Enregistrer la recette').click();
	await expect(page.getByRole('status').first()).toContainText('Recette enregistrée');
	await page.goto('/operations/recus');
	await expect(page.getByText('Sans reçu')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: /^Enregistrer le reçu/ }).click();
	await accessible();
	await field(/^Numéro du reçu/).fill('RF-2026-001');
	await button('Enregistrer le reçu').click();
	await expect(page.getByRole('status').first()).toContainText('Reçu enregistré');
	await expect(page.getByText('Reçu n° RF-2026-001')).toBeVisible();
	await page.goto('/reglages/association');
	await field(/^Objet de l’association/).fill('Pratique de la voile');
	await field(/^Numéro RNA/).fill('W123456789');
	await button('Enregistrer').first().click();
	await expect(page.getByRole('status').first()).toContainText('enregistr');
	await page.goto('/operations/recus');
	await page.getByRole('link', { name: /^Générer le reçu/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Générer le reçu fiscal');
	await accessible();
	await field(/^Nom et prénoms du donateur/).fill('Mme Exemple');
	await button('Générer le reçu').click();
	await expect(page.getByRole('status').filter({ hasText: 'Reçu généré' })).toBeVisible();
	await expect(page.getByRole('link', { name: /^Télécharger le PDF/ })).toBeVisible();
});

test('records a membership fee for a new member', async () => {
	await page.goto('/operations/cotisations/nouvelle');
	await page.getByText('Ajouter un nouvel adhérent').click();
	await field(/^Nom du nouvel adhérent/).fill('Lou Adhérent');
	await field('Montant (€)').fill('25');
	await field('Moyen de paiement').selectOption({ label: 'Virement' });
	await button('Enregistrer la cotisation').click();
	await expect(page.getByRole('status').first()).toContainText('Cotisation enregistrée');
	await expect(page.getByRole('link', { name: 'Lou Adhérent' }).first()).toBeVisible();
	await accessible();
});

test('enters several membership fees and income in a row, keeping the date and the way of payment', async () => {
	await page.goto('/operations/cotisations/nouvelle');
	await page.getByText('Ajouter un nouvel adhérent').click();
	await field(/^Nom du nouvel adhérent/).fill('Max Série');
	await field('Date d’encaissement').fill('2026-03-02');
	await field('Montant (€)').fill('20');
	await field('Moyen de paiement').selectOption({ label: 'Chèque' });
	await button('Enregistrer et en ajouter une autre').click();
	await expect(page.getByRole('status').first()).toContainText('en saisir une autre');
	await expect(field('Date d’encaissement')).toHaveValue('2026-03-02');
	await expect(field('Moyen de paiement')).toHaveValue('CHEQUE');
	await expect(field('Montant (€)')).toHaveValue('');
	await accessible();

	await page.goto('/operations/recette');
	await field('Date d’encaissement').fill('2026-03-03');
	await field('Montant (€)').fill('12');
	await field('Libellé').fill('Buvette');
	await field('Moyen de paiement').selectOption({ label: 'Espèces' });
	await field('Catégorie').selectOption({ label: 'Produits annexes' });
	await button('Enregistrer et en ajouter une autre').click();
	await expect(page.getByRole('status').first()).toContainText('en saisir une autre');
	await expect(field('Date d’encaissement')).toHaveValue('2026-03-03');
	await expect(field('Moyen de paiement')).toHaveValue('CASH');
	await expect(field('Libellé')).toHaveValue('');
});

test('presents an expense claim as already paid, and keeps the choice of the person', async () => {
	await page.goto('/depenses/nouvelle');
	await field(/Une note de frais/).check();
	await expect(field('Oui, elle est payée')).toBeChecked();
	await field('Non, elle reste à payer').check();
	await field(/Une facture d’un fournisseur/).check();
	await field(/Une note de frais/).check();
	await expect(field('Non, elle reste à payer')).toBeChecked();
});

test('sells at the counter once the module is enabled', async () => {
	const off = await page.goto('/comptoir');
	expect(off?.status()).toBe(404);
	// A disabled part is explained and leads somewhere, not to a bare code
	await expect(page.getByRole('link', { name: 'Revenir à l’accueil' })).toBeVisible();
	await page.goto('/reglages/modules');
	await field('Caisse enregistreuse').check();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('enregistr');
	await page.goto('/ventes');
	await page.getByRole('link', { name: 'Ouvrir la caisse' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Caisse' })).toBeVisible();
	// The till has the whole page: the way out is its own
	await expect(page.getByRole('navigation')).toHaveCount(0);
	await accessible();
	await page.getByRole('link', { name: /Quitter la caisse/ }).click();
	await page.getByRole('link', { name: 'Produits et tarifs' }).click();
	await page.getByRole('link', { name: 'Ajouter un produit' }).click();
	await field(/^Nom du produit/).fill('Crêpe');
	await field(/^Prix de vente/).fill('2');
	await field('Image', { exact: true }).setInputFiles({
		name: 'crepe.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	});
	await accessible();
	await button('Ajouter le produit').click();
	await expect(page.getByRole('status').first()).toContainText('Produit');
	await accessible();
	await page.getByRole('link', { name: 'Crêpe', exact: true }).click();
	await expect(page.getByRole('img', { name: 'Image actuelle : Crêpe' })).toBeVisible();
	await field(/^Prix de vente/).fill('2,50');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('row').filter({ hasText: 'Crêpe' })).toContainText('2,50');
	await page.getByRole('link', { name: 'Initiation voile', exact: true }).click();
	await field('En vente à la caisse').check();
	await button('Enregistrer', { exact: true }).click();
	await page.setViewportSize({ width: 320, height: 700 });
	for (const path of [
		'/ventes/produits',
		'/comptoir/produits/nouveau',
		'/comptoir/journee',
		'/comptoir'
	]) {
		await page.goto(path);
		expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
	}
	await page.setViewportSize({ width: 1280, height: 720 });
	await field('Ajouter un : Crêpe').click();
	await button('Retirer un : Crêpe').click();
	await field('Ajouter un : Initiation voile').click();
	await field('Ajouter un : Initiation voile').click();
	await expect(page.getByRole('status').filter({ hasText: 'Total' })).toContainText('48');
	await expect(page.getByLabel('Chèque vacances', { exact: true })).toBeVisible();
	await expect(page.getByLabel('Autre', { exact: true })).toBeVisible();
	await page.getByLabel('Espèces', { exact: true }).check();
	// Less than the total is refused where it is typed
	await page.getByLabel(/^Espèces reçues/).fill('10');
	await button('Encaisser').click();
	await expect(page.getByText(/^Il manque/)).toBeVisible();
	await expect(page.getByLabel(/^Espèces reçues/)).toBeFocused();
	await page.getByLabel(/^Espèces reçues/).fill('50');
	await expect(page.getByRole('status').filter({ hasText: 'Monnaie' })).toContainText('2,00');
	await expect(page.getByText('2 × Initiation voile')).toBeVisible();
	await button('Encaisser').click();
	await expect(page.getByText('Dernière vente')).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: 'Total' })).toContainText('0,00');
	await page.getByRole('link', { name: 'Voir le ticket' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('T');
	await page.goto('/comptoir/journee');
	await accessible();
	await expect(page.getByText('1 vente pour')).toBeVisible();
});

test('imports a bank statement from a CSV file', async () => {
	await page.goto('/banque/importer');
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from('Date;Libellé;Montant\n02/04/2027;DON PAR VIREMENT;80,00\n')
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('alert')).toContainText('Choisissez le compte bancaire');
	await field('Compte bancaire').selectOption({ index: 1 });
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from('Date;Libellé;Montant\n02/04/2027;DON PAR VIREMENT;80,00\n')
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('1 opération(s) importée(s)');
});

test('follows an investment grant and posts its yearly release', async () => {
	await page.goto('/exports/subventions');
	await page.getByRole('link', { name: 'Ajouter une subvention' }).click();
	await field(/^Subvention/).fill('Région : voiles');
	await field(/^Montant accordé/).fill('5000');
	await button('Ajouter la subvention').click();
	await expect(page.getByRole('status').first()).toContainText('Subvention ajoutée');
	await expect(page.getByRole('heading', { level: 1, name: 'Région : voiles' })).toBeVisible();
	await expect(page.getByText('En attente du matériel')).toBeVisible();
	await accessible();
	const record = new URL(page.url()).pathname;

	for (const name of ['Rattacher un versement', 'Rattacher le matériel']) {
		await page.getByRole('link', { name }).click();
		await expect(page.getByRole('heading', { level: 1 })).toContainText('la subvention');
		await accessible();
		await page.goto(record);
	}

	await page.getByRole('link', { name: 'Rattacher le matériel' }).click();
	await page.getByRole('checkbox').first().check();
	await button('Enregistrer le matériel').click();
	await expect(page.getByRole('status').first()).toContainText('Matériel financé enregistré');
	await expect(page.getByText('En attente du matériel')).toBeHidden();

	await page.getByRole('link', { name: 'Modifier la subvention' }).click();
	await accessible();
	await field(/^Subvention/).fill('Région : voiles neuves');
	await button('Enregistrer les modifications').click();
	await expect(page.getByRole('status').first()).toContainText('mise à jour');

	await page.goto('/exports/subventions');
	await accessible();
	await page.getByRole('link', { name: 'Région : voiles neuves' }).click();
	await page.getByRole('link', { name: 'Modifier la subvention' }).click();
	await page.getByRole('link', { name: 'Supprimer la subvention…' }).click();
	await accessible();
	await button('Supprimer la subvention').click();
	await expect(page.getByRole('status').first()).toContainText('Subvention supprimée');
	await expect(page.getByRole('link', { name: 'Région : voiles neuves' })).toHaveCount(0);
});

test('plans, records and checks the working time once the module is enabled', async () => {
	test.setTimeout(90_000);
	await page.goto('/reglages/modules');
	await page.getByRole('checkbox', { name: /Temps de travail/ }).check();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toBeVisible();

	await page.goto('/temps');
	await page.getByRole('link', { name: 'Personnes', exact: true }).first().click();
	await accessible();
	await page.getByRole('link', { name: 'Ajouter avec un contrat' }).click();
	await accessible();
	await field(/^Prénom et nom/).fill('Camille');
	await field(/^Début du contrat/).fill('2025-01-01');
	await button('Ajouter à l’équipe').click();
	await expect(page.getByRole('status')).toContainText('ajoutée');

	await page.goto('/temps/planifier?annee=2027');
	await accessible();
	await page.getByRole('checkbox', { name: 'Camille' }).check();
	await button('Appliquer à la période').click();
	await expect(page.getByRole('status')).toContainText('365 jours planifiés');

	await page.goto('/temps?annee=2027');
	await accessible();
	await page.getByRole('link', { name: 'Camille', exact: true }).first().click();
	await expect(page.getByText('dépasse le forfait')).toBeVisible();
	await accessible();

	await page.getByRole('link', { name: 'Ajuster le reste de l’année' }).click();
	await accessible();
	await button('Appliquer au prévisionnel').click();
	await expect(page.getByRole('status')).toContainText('Prévisionnel ajusté');
	const sheet = new URL(page.url()).pathname;

	// A week that is over: nothing is filled in until someone enters it
	await page.goto('/temps/planifier?annee=2025');
	await page.getByRole('checkbox', { name: 'Camille' }).check();
	await button('Appliquer à la période').click();
	await expect(page.getByRole('status')).toContainText('365 jours planifiés');
	await page.goto(`${sheet}?vue=semaine&du=2025-03-03`);
	const monday = page.getByRole('textbox', { name: /^03\/03\/2025/ });
	await expect(monday).toHaveValue('');
	await monday.fill('8h30');
	await page.getByRole('combobox', { name: 'Absence, 04/03/2025' }).selectOption('C');
	await expect(page.getByText('2 case(s) modifiée(s)')).toBeVisible();
	await accessible();
	await button('Enregistrer').last().click();
	await expect(page.getByRole('status')).toContainText('2 journée(s) enregistrée(s)');
	await expect(monday).toHaveValue('8h30');
	await expect(page.getByText(/Saisi par/).first()).toBeVisible();

	// The end of the year follows the plan as it is typed
	await page.goto(`${sheet}?vue=mois&mois=2027-03`);
	const landing = page.getByText(/^Atterrissage au 31 décembre 2027/);
	const before = await landing.innerText();
	await page.getByRole('textbox', { name: /^01\/03\/2027/ }).fill('10');
	await expect(landing).not.toHaveText(before);
	await accessible();
	await page.getByRole('button', { name: 'Annuler' }).click();
	await expect(landing).toHaveText(before);

	await page.goto(`${sheet}?vue=mois&mois=2027-03`);
	await page.getByRole('textbox', { name: /^02\/03\/2027/ }).fill('C');
	await button('Enregistrer').last().click();
	await expect(page.getByRole('status')).toContainText('1 journée(s) enregistrée(s)');
	await accessible();

	await page.goto(`${sheet}/heures-sup?annee=2027`);
	await field(/^Date/).fill('2027-03-06');
	await field(/^Heures/).fill('4');
	await button('Déclarer').click();
	await expect(page.getByRole('status')).toContainText('déclarées');
	await accessible();

	// From the hours to the record, with the contracts on it
	await page.goto(sheet);
	await page.getByRole('link', { name: 'Fiche et contrats' }).click();
	await expect(page).toHaveURL(/\/temps\/personnes\/\d+$/);
	const record = new URL(page.url()).pathname;
	await accessible();
	await page.getByRole('link', { name: 'Ajouter un contrat' }).click();
	await accessible();
	await page.goto(record);
	await page.getByRole('link', { name: /^Modifier le contrat du/ }).click();
	await accessible();
	await expect(field(/^Jours travaillés par semaine/)).toHaveValue('5');
	await field(/^Jours travaillés par semaine/).selectOption('6');
	await field(/^Jours de congés/).fill('30');
	await button('Enregistrer le contrat').click();
	await expect(page.getByRole('status')).toContainText('Contrat mis à jour');
	await expect(page.getByText('6 jours par semaine, 30 jours de congés')).toBeVisible();

	await page.goto(`${record}/modifier`);
	await accessible();
	await field(/^Solde, en jours/).fill('neuf');
	await button('Enregistrer la fiche').click();
	await expect(page.getByText('Indiquez un nombre de jours').first()).toBeVisible();
	await field(/^Solde, en jours/).fill('-9');
	await field(/^Au/).fill('2027-05-31');
	await button('Enregistrer la fiche').click();
	await expect(page.getByRole('status')).toContainText('Fiche mise à jour');
	await page.goto(`${sheet}?annee=2027`);
	await expect(page.getByText(/solde repris au 31\/05\/2027 : −9 jours/i)).toBeVisible();
	await accessible();

	await page.goto('/temps/paie?mois=2027-03');
	await accessible();
	await page.getByRole('link', { name: 'Camille', exact: true }).click();
	await accessible();
	await page.getByRole('link', { name: 'Primes, acompte, frais, observations' }).click();
	await accessible();
	await field(/^Prime brute/).fill('120');
	await button('Enregistrer').click();
	await expect(page.getByText('120,00 €')).toBeVisible();
	await button('Valider la fiche').click();
	await expect(page.getByText(/^Validée le/)).toBeVisible();
	const payslip = page.getByRole('link', { name: /^Télécharger la fiche/ });
	const pdf = await page.request.get((await payslip.getAttribute('href'))!);
	expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
	const payroll = new URL(page.url()).pathname;
	await accessible();

	await page.setViewportSize({ width: 320, height: 700 });
	for (const path of [
		'/temps?annee=2027',
		'/temps/paie?mois=2027-03',
		payroll,
		'/temps/personnes',
		record,
		`${sheet}?annee=2027`,
		`${sheet}?vue=semaine`,
		`${sheet}?vue=mois`
	]) {
		await page.goto(path);
		expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
	}
	await page.setViewportSize({ width: 1280, height: 720 });
});

test('explains to an account with no time record where its hours are', async () => {
	await page.goto('/mes-heures');
	await expect(page.getByRole('heading', { name: 'Mes heures' })).toBeVisible();
	await expect(page.getByText('Aucune fiche de temps n’est liée')).toBeVisible();
	await accessible();
	await page.goto('/reglages/rappels');
	await expect(page.getByText('curl -fsS')).toBeVisible();
	await accessible();
});

test('shows the inventory as a graph and rearranges it', async () => {
	test.setTimeout(90_000);
	await page.goto('/inventaire/classement');
	await page.getByRole('link', { name: 'Nouveau parc dans Dériveurs' }).click();
	await field(/^Nom/).fill('Parc course');
	await button('Enregistrer').click();
	await page.goto('/inventaire/nouveau');
	await field(/^Nom \(facultatif\)/).fill('Zodiac de course');
	await field(/^Famille ou parc/).selectOption({ label: 'Dériveurs · Flotte école' });
	await field(/^Date d’acquisition/).fill('2026-05-01');
	await button('Créer', { exact: true }).click();
	await expect(page.getByRole('status').first()).toContainText('Fiche créée');

	await page.goto('/inventaire/graphe');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inventaire en graphe');
	// Closed on opening: only the families show, until the depth buttons or a family are used
	await expect(page.getByRole('button', { name: /^Famille Dériveurs/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Parc Flotte école' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Parcs', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Parc Flotte école' })).toBeVisible();
	await page.getByRole('button', { name: 'Équipements', exact: true }).click();
	await accessible();
	await page.getByRole('button', { name: 'Équipement Zodiac de course' }).click();
	await expect(page.getByRole('link', { name: 'Ouvrir la fiche' })).toBeVisible();
	await expect(page.getByRole('button', { name: /Déplacer/ })).toHaveCount(0);

	await button('Réorganiser').click();
	await expect(page.getByText('Réorganisation.')).toBeVisible();
	await page.getByRole('button', { name: 'Équipements', exact: true }).click();
	await page.getByRole('button', { name: 'Équipement Zodiac de course' }).click();
	await accessible();

	// Dragging onto a park (both cards must be in the window: the mouse does not leave it)
	await page.setViewportSize({ width: 1280, height: 1000 });
	const zodiac = page.getByRole('button', { name: 'Équipement Zodiac de course' });
	await zodiac.scrollIntoViewIfNeeded();
	const from = await zodiac.boundingBox();
	const to = await page.getByRole('button', { name: 'Parc Parc course' }).boundingBox();
	await page.mouse.move(from!.x + 20, from!.y + 15);
	await page.mouse.down();
	await page.mouse.move(from!.x + 40, from!.y + 30, { steps: 3 });
	await page.mouse.move(to!.x + 30, to!.y + 15, { steps: 8 });
	await page.mouse.up();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (1)' })).toBeVisible();
	await expect(page.getByText('Flotte école → Parc course')).toBeVisible();
	await accessible();

	await page.setViewportSize({ width: 1280, height: 720 });
	// Moving is undone, then done again through the list, which needs no mouse
	await page.getByRole('button', { name: 'Annuler', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (0)' })).toBeVisible();
	await page.getByRole('button', { name: 'Équipement Zodiac de course' }).click();
	await field('Déplacer vers…').selectOption({ label: 'Dériveurs › Parc course' });
	await button('Déplacer', { exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (1)' })).toBeVisible();

	// Leaving with something unapplied asks first
	await page.getByRole('link', { name: '← Inventaire' }).click();
	const warning = page.getByRole('dialog', { name: 'Modifications non enregistrées' });
	await expect(warning).toBeVisible();
	await warning.getByRole('button', { name: 'Rester sur la page' }).click();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (1)' })).toBeVisible();

	await button('Appliquer').click();
	await expect(page.getByRole('status')).toContainText('Déplacement enregistré');
	await expect(page).toHaveURL(/\/inventaire\/graphe$/);
	await page.goto('/inventaire/graphe');
	await page.getByRole('button', { name: 'Équipements', exact: true }).click();
	await page.getByRole('button', { name: 'Équipement Zodiac de course' }).click();
	await expect(page.getByText('Dériveurs › Parc course')).toBeVisible();
});

test('adds to the inventory from the graph, which pans, fills the screen and filters', async () => {
	test.setTimeout(90_000);
	await page.goto('/inventaire/graphe');
	await page.getByRole('button', { name: /^Établissement/ }).click();
	await page.getByRole('link', { name: 'Ajouter une famille' }).click();
	await field(/^Nom/).fill('Famille du graphe');
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Famille enregistrée');
	await expect(page).toHaveURL(/\/inventaire\/graphe$/);

	// Back on the graph as it was left, the new family in it
	await page.getByRole('button', { name: 'Famille Famille du graphe' }).click();
	await page.getByRole('link', { name: 'Ajouter un parc' }).click();
	await field(/^Nom/).fill('Parc du graphe');
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('Parc créé');
	await expect(page).toHaveURL(/\/inventaire\/graphe$/);
	const park = page.getByRole('button', { name: 'Parc Parc du graphe' });
	await expect(park).toBeVisible();
	await park.click();
	await page.getByRole('link', { name: 'Ajouter un équipement ici' }).click();
	await field(/^Nom \(facultatif\)/).fill('Annexe du graphe');
	await field(/^Date d’acquisition/).fill('2026-05-02');
	await button('Créer', { exact: true }).click();
	await expect(page.getByRole('status')).toContainText('Fiche créée');
	await expect(page).toHaveURL(/\/inventaire\/graphe$/);
	await expect(page.getByRole('button', { name: 'Équipement Annexe du graphe' })).toBeVisible();

	// An ensemble made from the park takes the equipment chosen, which stays shown as equipment
	await page.getByRole('link', { name: 'Créer un ensemble ici' }).click();
	await field(/^Nom de l’ensemble/).fill('Ensemble du graphe');
	await page.getByRole('checkbox', { name: /^Annexe du graphe/ }).check();
	await button('Créer l’ensemble').click();
	await expect(page.getByRole('status')).toContainText('Ensemble créé');
	await expect(page).toHaveURL(/\/inventaire\/graphe$/);
	await page.getByRole('button', { name: 'Équipements', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Ensemble Ensemble du graphe' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Équipement Annexe du graphe' })).toBeVisible();

	// Dragging the background moves the graph
	await page.setViewportSize({ width: 800, height: 600 });
	await page.goto('/inventaire/graphe');
	await page.getByRole('button', { name: 'Équipements', exact: true }).click();
	const zone = page.getByRole('region', { name: 'Zone du graphe, défilable' });
	await accessible();
	const box = (await zone.boundingBox())!;
	const before = await zone.evaluate((element) => element.scrollLeft);
	// The strip of column titles holds nothing to click: the scrollbar and the cards are avoided
	await page.mouse.move(box.x + box.width - 100, box.y + 10);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width - 400, box.y + 10, { steps: 6 });
	await page.mouse.up();
	expect(await zone.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before);
	// The graph came back as it was left (the park chosen), and dragging did not choose anything else
	await expect(page.getByRole('button', { name: 'Parc Parc du graphe' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Full screen, then back
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.getByRole('button', { name: 'Plein écran' }).click();
	await expect(page.getByRole('button', { name: 'Quitter le plein écran' })).toBeVisible();
	await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
	// Rearranging is offered in full screen too, without leaving it
	await button('Réorganiser').click();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (0)' })).toBeVisible();
	await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
	await button('Quitter la réorganisation').click();
	await expect(page.getByRole('heading', { name: 'Modifications en attente (0)' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Quitter le plein écran' }).click();
	await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);

	// What left the park is shown only when asked
	const left = field('Afficher aussi le matériel sorti du parc');
	await left.check();
	await left.uncheck();
	await expect(page.getByRole('button', { name: 'Équipement Annexe du graphe' })).toBeVisible();
});

test('puts part of an expense on equipment and adjusts the spread', async () => {
	test.setTimeout(90_000);
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Shipchandler');
	await field(/^Objet de la dépense/).fill('Entretien de la flotte');
	await field(/^Montant total/).fill('120');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await expect(page.getByRole('heading', { name: 'Rattachement au matériel' })).toBeVisible();
	await expect(page.getByText('0 ligne sur 1 rattachée')).toBeVisible();
	await accessible();

	await page.getByRole('link', { name: 'Rattacher', exact: true }).click();
	await expect(page.getByText('Reste à rattacher : 120,00')).toBeVisible();
	await accessible();
	await choose(/^Rattacher à/, 'Matériel : Radeau');
	await field(/^Montant à rattacher/).fill('50');
	await button('Rattacher', { exact: true }).click();
	// Back on the expense, which now shows where the line went and what is left
	await expect(page.getByRole('status')).toContainText('Dépense rattachée');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await expect(page.getByText('Reste 70,00')).toBeVisible();
	await page.getByRole('link', { name: 'Radeau' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Coût rattaché');
	await expect(page.getByRole('table', { name: 'Répartition par fiche' })).toContainText('50,00');
	await accessible();

	// The rest goes to a family, spread over what it holds, then adjusted by hand
	await page.goBack();
	await page.getByRole('link', { name: 'Continuer' }).click();
	await expect(page.getByText('Reste à rattacher : 70,00')).toBeVisible();
	await choose(/^Rattacher à/, 'Famille : Sécurité');
	await expect(field(/^Montant à rattacher/)).toHaveValue('70,00');
	await button('Rattacher', { exact: true }).click();
	await expect(page.getByRole('status')).toContainText('Dépense rattachée');
	await expect(page.getByText('Rattachée', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Sécurité' }).click();
	await page.getByRole('link', { name: 'Ajuster la répartition' }).click();
	await accessible();
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('status')).toContainText('Répartition enregistrée');
	// Saved from the expense, so back on the expense
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');

	// Equipment is added to an allocation from its adjusting page, which turns it into a selection
	await page.getByRole('link', { name: 'Sécurité' }).click();
	await page.getByRole('link', { name: 'Ajuster la répartition' }).click();
	await page.getByRole('link', { name: 'Ajouter du matériel' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajouter du matériel');
	await accessible();
	await page.getByRole('checkbox', { name: /Zodiac de course/ }).check();
	await button('Ajouter', { exact: true }).click();
	await expect(page.getByRole('status')).toContainText('Matériel ajouté');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajuster la répartition');
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await expect(page.getByRole('link', { name: 'Zodiac de course' }).first()).toBeVisible();

	await page.goto('/inventaire/affectations');
	await expect(page.getByRole('table', { name: 'Coûts rattachés' })).toContainText(
		'Entretien de la flotte'
	);
	await accessible();
	await page.goto('/inventaire/couts');
	await expect(page.getByRole('heading', { name: 'Coûts du matériel par exercice' })).toBeVisible();
	await expect(page.getByRole('table', { name: 'Contrôle par compte' })).toContainText('Carburant');
	await accessible();
	await page.goto('/inventaire/1');
	await expect(page.getByRole('heading', { name: 'Coûts rattachés' })).toBeVisible();
	await accessible();

	// Deleting an allocation gives its part back
	await page.goto('/inventaire/affectations');
	await page.getByRole('link', { name: 'Entretien de la flotte' }).first().click();
	await page.getByRole('link', { name: 'Modifier', exact: true }).click();
	await accessible();
	await page.getByText('Supprimer le rattachement').first().click();
	await button(/Confirmer : supprimer le rattachement/i).click();
	await expect(page.getByRole('status')).toContainText('Rattachement supprimé');
});

test('shows the lines of a split invoice when creating a value from it', async () => {
	test.setTimeout(90_000);
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Voilerie du port');
	await field(/^Objet de la dépense/).fill('Focs et visserie');
	await field(/^Montant total/).fill('100');
	await choose(
		/^Catégorie\s\(obligatoire\)/,
		'Immobilisation : bateaux, moteurs et matériel nautique'
	);
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	const record = page.url();
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.getByRole('link', { name: 'Ajouter un justificatif' }).click();
	await field('Ajouter un fichier').setInputFiles({
		name: 'facture.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	});
	await button('Ajouter', { exact: true }).click();
	await expect(page).toHaveURL(record);
	await expect(page.getByRole('link', { name: 'facture.png' })).toBeVisible();
	await page.goto(`${record}/ventilation`);
	// The invoice stays in view while it is split
	await expect(page.getByRole('complementary', { name: 'Facture' })).toBeVisible();
	await expect(
		page.getByRole('complementary', { name: 'Facture' }).getByAltText('Facture : facture.png')
	).toBeVisible();
	await accessible();
	await field('Libellé').first().fill('Focs');
	await field('Montant (€)').first().fill('60');
	await field('Libellé').nth(1).fill('Visserie');
	await field('Montant (€)').nth(1).fill('40');
	await field(/^Catégorie$/)
		.nth(1)
		.fill('Carburant');
	await page.getByRole('option', { name: 'Carburant', exact: true }).click();
	await button('Enregistrer la répartition').click();
	await expect(page.getByRole('status')).toContainText('Répartition enregistrée');

	// The expense lists its lines, each to put on equipment, and comes back after each one
	await expect(page.getByText('0 ligne sur 2 rattachée')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Rattacher', exact: true }).first().click();
	await expect(page.getByText('Cette facture est découpée en 2 lignes')).toBeVisible();
	await expect(field(/^Montant \(€\)/)).toHaveValue('60,00');
	await accessible();
	await page.getByRole('link', { name: 'Reprendre ce montant' }).click();
	await expect(field(/^Montant \(€\)/)).toHaveValue('40,00');
	await page.getByRole('link', { name: 'Reprendre le montant des immobilisations' }).click();
	await expect(field(/^Montant \(€\)/)).toHaveValue('60,00');
	// A park can be ticked at once from a searchable list
	await field(/^Cocher d’un coup/).selectOption('Parc : Flotte école');
	await expect(
		page
			.getByRole('group', { name: /^Équipements concernés/ })
			.getByRole('checkbox', { checked: true })
	).not.toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Créer un équipement' })).toBeVisible();
	await button('Enregistrer et passer à la ligne suivante').click();
	// A value over several records asks for its spread, then the flow goes on
	await expect(page.getByRole('heading', { name: 'Répartir la valeur' })).toBeVisible();
	await button('Enregistrer la répartition').click();
	// Next comes the charge line, to allocate
	await expect(page.getByText('Reste à rattacher : 40,00')).toBeVisible();
	await accessible();
	await choose(/^Rattacher à/, 'Matériel : Radeau');
	await button('Rattacher', { exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await expect(page.getByText('2 lignes sur 2 rattachées')).toBeVisible();
});

test('the data check finds nothing wrong after the journeys', async () => {
	await page.goto('/reglages/controles');
	await expect(page.getByRole('heading', { name: 'Tout est cohérent' })).toBeVisible();
	await accessible();
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Cohérence des écritures' })).toHaveCount(0);
});

test('checks the stored files against the records', async () => {
	await page.goto('/reglages/controles');
	await page.getByRole('link', { name: 'Contrôler les fichiers' }).click();
	await expect(
		page.getByRole('heading', { level: 1, name: 'Contrôle des fichiers' })
	).toBeVisible();
	await page.getByRole('button', { name: 'Contrôler les fichiers' }).click();
	await expect(page.getByRole('heading', { name: 'Tout est en ordre' })).toBeVisible();
	await expect(page.getByText(/fiche\(s\) pointent vers un fichier/)).toBeVisible();
	await accessible();
});

test('keeps the menu up to date while several people work', async () => {
	const bills = page.getByRole('link', { name: /^À faire/ });
	const count = async () => Number((await bills.innerText()).match(/\d+/)?.[0] ?? 0);
	await page.goto('/repertoire');
	const before = await count();

	// The same account in another window records a bill: this one is not touched
	const other = await page.context().newPage();
	await other.goto('/depenses/nouvelle', { waitUntil: 'networkidle' });
	await other.getByText('Ajouter un nouveau fournisseur').click();
	await other.getByLabel(/^Nom du nouveau fournisseur/).fill('Fournisseur du menu');
	await other.getByLabel(/^Objet de la dépense/).fill('Cordage');
	await other.getByLabel(/^Montant total/).fill('10');
	await other.getByLabel(/^Catégorie\s\(obligatoire\)/).fill('Carburant');
	await other.getByRole('option', { name: 'Carburant', exact: true }).click();
	await other.getByLabel('Non, elle reste à payer').check();
	await other.getByRole('button', { name: 'Enregistrer la dépense' }).click();
	await expect(other.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await other.close();

	await page.getByRole('link', { name: 'Conventions', exact: true }).click();
	await expect.poll(count).toBe(before + 1);
});

test('filters the lists with a hint in the search boxes', async () => {
	await page.goto('/depenses');
	const search = field('Rechercher');
	await expect(search).toHaveAttribute('placeholder', /Fournisseur/);
	await search.fill('zzz-introuvable');
	await expect(page.getByText('Aucune dépense ne correspond.')).toBeVisible();
	await search.fill('');
	// A long list of categories is searched, not scrolled
	await field('Catégorie', { exact: true }).fill('carbu');
	await page.getByRole('option', { name: 'Carburant', exact: true }).click();
	await expect(page).toHaveURL(/categorie=\d+/);
	await expect(page.getByRole('link', { name: /^20\d\d-\d{4}$/ }).first()).toBeVisible();
	await page.goto('/depenses');
	await search.fill('Station');
	await expect(page.getByRole('link', { name: /^20\d\d-\d{4}$/ }).first()).toBeVisible();
	await accessible();
	for (const path of ['/repertoire', '/ventes?type=devis', '/ventes/produits', '/operations']) {
		await page.goto(path);
		await expect(field('Rechercher').first()).toHaveAttribute('placeholder', /.+/);
	}
});

test('confirms what is created and lets several expenses be entered in a row', async () => {
	await page.goto('/depenses/nouvelle');
	await choose(/^Fournisseur/, 'Station du port');
	await field(/^Objet de la dépense/).fill('Essence de la série');
	await field(/^Montant total/).fill('12');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer et en ajouter une autre').click();
	await expect(page.getByRole('status').first()).toContainText('enregistrée');
	await expect(page).toHaveURL(/\/depenses\/nouvelle$/);
	await expect(field(/^Objet de la dépense/)).toHaveValue('');

	await choose(/^Fournisseur/, 'Station du port');
	await field(/^Objet de la dépense/).fill('Seconde de la série');
	await field(/^Montant total/).fill('8');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('status').first()).toContainText('enregistrée');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');

	// The same expense again: who, what and how much are kept, the invoice number is not
	await page.getByRole('link', { name: 'Dupliquer' }).click();
	await expect(field(/^Objet de la dépense/)).toHaveValue('Seconde de la série');
	await expect(field(/^Numéro de la facture/)).toHaveValue('');
	await accessible();
});

test('asks on a page of its own before an action nobody can undo', async () => {
	// A loan: the page says what disappears, and leaving it changes nothing
	await page.goto('/emprunts/nouveau');
	await field(/^Nom de l’emprunt/).fill('Prêt à effacer');
	await field(/^Capital emprunté/).fill('1000');
	await field(/^Date du contrat/).fill('2026-02-01');
	await button('Enregistrer l’emprunt').click();
	await expect(page.getByRole('status')).toContainText('Emprunt enregistré');
	const loan = page.url();
	await page.goto(`${loan}/modifier`);
	await page.getByRole('link', { name: 'Supprimer l’emprunt…' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Supprimer l’emprunt');
	await expect(page.getByText('La suppression est définitive')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Annuler' }).click();
	await expect(page).toHaveURL(new RegExp(`${loan}$`));
	await page.goto(`${loan}/supprimer`);
	await button('Supprimer l’emprunt').click();
	await expect(page.getByRole('status')).toContainText('Emprunt supprimé');

	// An expense: cancelling leaves it visible, marked as cancelled
	await page.goto('/depenses');
	await page
		.getByRole('row', { name: /Seconde de la série/ })
		.getByRole('link')
		.first()
		.click();
	await expect(page).toHaveURL(/\/depenses\/\d+/);
	const purchase = new URL(page.url()).pathname;
	await page.goto(`${purchase}/modifier`);
	await page.getByRole('link', { name: 'Annuler la dépense…' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annuler la dépense');
	await accessible();
	await button('Annuler la dépense').click();
	await expect(page.getByRole('status')).toContainText('Dépense annulée');
});

test('lands back on the row after saving from a long list, and gives no filled form on browser back', async () => {
	await page.setViewportSize({ width: 1000, height: 320 });
	await page.goto('/depenses');
	await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
	const row = page.getByRole('row').last().getByRole('link').first();
	const id = ((await row.getAttribute('id')) ?? '').replace('depense-', '');
	expect(id).not.toBe('');
	await row.click();
	await expect(page).toHaveURL(new RegExp(`/depenses/${id}\\?origine=`));
	await page.getByRole('link', { name: 'Modifier' }).first().click();
	await button('Enregistrer les modifications').click();
	await expect(page).toHaveURL(new RegExp(`/depenses#depense-${id}$`));
	await expect(page.locator(`#depense-${id}`)).toBeInViewport();
	await page.setViewportSize({ width: 1280, height: 720 });

	// A refused form keeps what was typed, the new supplier included
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Fournisseur refusé');
	await field(/^Objet de la dépense/).fill('Dépense refusée');
	await field(/^Montant total/).fill('0');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();
	await expect(field(/^Nom du nouveau fournisseur/)).toHaveValue('Fournisseur refusé');
	await expect(field(/^Objet de la dépense/)).toHaveValue('Dépense refusée');
	await accessible();

	// Browser back after an entry: the empty form, never the one just sent
	await page.goto('/depenses/nouvelle');
	await page.getByText('Ajouter un nouveau fournisseur').click();
	await field(/^Nom du nouveau fournisseur/).fill('Fournisseur du retour');
	await field(/^Objet de la dépense/).fill('Dépense du retour');
	await field(/^Montant total/).fill('9');
	await choose(/^Catégorie\s\(obligatoire\)/, 'Carburant');
	await field('Non, elle reste à payer').check();
	await button('Enregistrer la dépense').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dépense');
	await page.goBack();
	await expect(page).toHaveURL(/\/depenses\/nouvelle$/);
	await expect(field(/^Objet de la dépense/)).toHaveValue('');
});

test('says what a new contact is close to, and enters several in a row', async () => {
	const structure = () => page.getByRole('radio', { name: /Une structure/ }).check();
	const name = field(/^Nom de la structure/);
	await page.goto('/repertoire/nouveau', { waitUntil: 'networkidle' });
	await structure();
	await name.fill('Lucie Serie');
	await button('Enregistrer et en ajouter un autre').click();
	await expect(page.getByRole('status').first()).toContainText('Lucie Serie');
	await page.waitForLoadState('networkidle');
	await structure();
	await expect(name).toHaveValue('');
	await name.fill('SERIE Lucie');
	await button('Enregistrer', { exact: true }).click();
	await expect(
		page.getByText('« Lucie Serie » existe déjà : est-ce le même contact ?')
	).toBeVisible();
	await expect(page.getByRole('link', { name: 'Voir sa fiche' })).toBeVisible();
	await accessible();

	// The same registration number under another name is flagged too, spaces apart
	await page.goto('/repertoire/nouveau', { waitUntil: 'networkidle' });
	await structure();
	await name.fill('Association Siret Un');
	await expect(field('SIRET')).toBeHidden();
	await page.getByRole('checkbox', { name: /Fournisseur/ }).check();
	await field('SIRET').fill('11122233344455');
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Association Siret Un');
	await page.goto('/repertoire/nouveau', { waitUntil: 'networkidle' });
	await structure();
	await name.fill('Siret Deux');
	await page.getByRole('checkbox', { name: /Fournisseur/ }).check();
	await field('SIRET').fill('111 222 333 44455');
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByText('« Association Siret Un » existe déjà : est-ce')).toBeVisible();
	await button('Créer quand même').click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Siret Deux');

	// An organisation that funds is offered first, marked, when choosing the organisation of an agreement
	await page.goto('/conventions/nouvelle');
	await field(/^Titre de la convention/).fill('Aide du mois');
	await field(/^Montant prévu/).fill('100');
	await field(/^Date de signature/).fill('2027-02-01');
	await field(/^Début d’application/).fill('2027-02-01');
	await field(/^Fin d’application/).fill('2027-02-28');
	await choose(/^Organisme/, 'Association Siret Un');
	await button('Enregistrer la convention').click();
	await expect(page.getByRole('status')).toContainText('Convention enregistrée');
	await page.goto('/conventions/nouvelle');
	await page.waitForLoadState('networkidle');
	await field(/^Organisme/).fill('Association Siret');
	await expect(
		page.getByRole('option', { name: 'Association Siret Un · financeur', exact: true })
	).toBeVisible();
});

test('offers a person as a supplier once tagged so', async () => {
	await page.goto('/repertoire/nouveau', { waitUntil: 'networkidle' });
	await field(/^Prénom/).fill('Odile');
	await field('Nom', { exact: true }).fill('Farigol');
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Farigol');
	const person = page.url();
	await page.goto('/depenses/nouvelle', { waitUntil: 'networkidle' });
	await field(/^Fournisseur/).fill('Farigol');
	await expect(page.getByRole('option', { name: /Farigol/ })).toHaveCount(0);
	await page.goto(`${person}/modifier`);
	await page.getByRole('checkbox', { name: /Fournisseur/ }).check();
	await accessible();
	await button('Enregistrer', { exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Farigol');
	await page.goto('/depenses/nouvelle', { waitUntil: 'networkidle' });
	await field(/^Fournisseur/).fill('Farigol');
	await expect(page.getByRole('option', { name: /Farigol/ })).toBeVisible();
	// One line in the directory, under both filters
	await page.goto('/repertoire?q=Farigol');
	await expect(page.getByRole('row').filter({ hasText: 'Farigol' })).toHaveCount(1);
});

test('asks for a first line before a draft can be validated, and duplicates a document', async () => {
	await page.goto('/ventes/nouveau?type=devis');
	await choose(/^Client/, 'École des Mouettes');
	await field(/^Objet\s\(obligatoire\)/).fill('Devis à dupliquer');
	await button('Continuer').click();
	await expect(page.getByRole('status').first()).toContainText('Brouillon de devis créé');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Posons les produits');
	await page.goto(page.url().replace('/preparer/produits', ''));
	await expect(button('Valider et numéroter')).toHaveCount(0);
	await expect(page.getByText('Ajoutez au moins une ligne')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Ajouter des produits' })).toBeVisible();
	await button('Dupliquer').click();
	await expect(page.getByRole('status').first()).toContainText('Brouillon créé à partir');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('brouillon');
	await accessible();
});

test('cancels an unpaid invoice by a credit note after a page that says what follows', async () => {
	await page.goto('/ventes/nouveau?type=factures');
	await choose(/^Client/, 'École des Mouettes');
	await field(/^Objet\s\(obligatoire\)/).fill('Facture à annuler');
	await field('Désignation').first().fill('Séance');
	await field('Quantité').first().fill('1');
	await field('Prix unitaire (€)').first().fill('80');
	await button('Enregistrer et relire').click();
	await button('Valider et numéroter').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/F\d{4}-\d+/);
	const invoice = page.url();
	await page.getByRole('link', { name: 'Annuler par un avoir…' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Annuler la facture par un avoir'
	);
	await expect(page.getByText('Cette opération ne peut pas être défaite')).toBeVisible();
	await accessible();
	await button('Émettre l’avoir').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/A\d{4}-\d+/);
	expect((await page.goto(`${invoice}/avoir`))?.status()).toBe(404);
});

test('warns before the same cash deposit is entered twice', async () => {
	const enter = async () => {
		await page.goto('/operations/mouvement');
		await field(/^Montant/).fill('12,34');
		await button('Enregistrer le mouvement').click();
	};
	await enter();
	await expect(page.getByRole('status')).toContainText('Mouvement enregistré');
	await enter();
	await expect(page.getByText(/Ce mouvement est peut-être déjà enregistré/).first()).toBeVisible();
	await expect(field(/^Montant/)).toHaveValue('12,34');
	await accessible();
	await page.getByRole('checkbox', { name: 'C’est un autre mouvement' }).check();
	await button('Enregistrer le mouvement').click();
	await expect(page).toHaveURL(/\/caisse$/);

	const day = new Date().toLocaleDateString('sv').replaceAll('-', '');
	await page.goto('/banque/importer');
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'especes.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				start: day,
				end: day,
				balance: '1500.00',
				lines: [['ESP1', day, '56.78', 'VERST DEPOT AUTOMATE']]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('1 opération(s) importée(s)');
	await page.goto('/operations/mouvement');
	await field(/^Montant/).fill('56,78');
	await button('Enregistrer le mouvement').click();
	await expect(page.getByRole('status')).toContainText('rapprochez-les ci-dessous');
	await expect(field(/^Montant/)).toHaveValue('');
	await accessible();
	await button(/^Rapprocher : VERST DEPOT AUTOMATE/).click();
	await expect(page.getByRole('status')).toContainText('rapprochée du mouvement');
	await expect(page.getByRole('heading', { name: /^Déjà saisis à la main/ })).toHaveCount(0);
});

test('goes back to where it started from a cash movement, and opens the closing without a year', async () => {
	await page.goto('/operations/mouvement');
	await expect(page.getByRole('link', { name: 'Annuler' })).toHaveAttribute('href', '/caisse');
	await page.goto('/exports/cloture');
	await expect(page).toHaveURL(/\/exports\/cloture/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Clôturer l’exercice');
	await expect(page.getByRole('heading', { name: 'Les étapes, dans l’ordre' })).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: 'Prochaine étape' })).toBeVisible();
	await expect(page.getByRole('listitem').filter({ hasText: 'Pour mémoire' })).toHaveCount(1);
	await accessible();
});

test('lists the one-off imports apart from the regular ones', async () => {
	await page.goto('/reglages');
	await page.getByRole('link', { name: 'Démarrer ou reprendre l’existant', exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Démarrer ou reprendre l’existant'
	);
	await expect(page.getByRole('heading', { name: 'À faire une fois' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'À faire régulièrement' })).toBeVisible();
	await expect(page.locator('strong', { hasText: 'Soldes d’ouverture' })).toBeVisible();
	await expect(
		page.getByRole('main').getByRole('link', { name: /^Importer un relevé/ })
	).toHaveAttribute('href', '/banque/importer');
	await accessible();
});

test('hands over an invitation link when no mail server is set up', async () => {
	await page.goto('/reglages/utilisateurs/inviter');
	await field(/^Nom/).fill('Camille Lien');
	await field(/^Adresse e-mail/).fill('camille.lien@example.org');
	await button('Créer le compte et obtenir le lien').click();
	await expect(page.getByRole('textbox', { name: 'Lien d’invitation' })).toHaveValue(
		/\/mot-de-passe\/\w+/
	);
	await accessible();
});

test('invites only once e-mail is configured', async () => {
	await page.goto('/reglages/utilisateurs/inviter');
	await expect(page.getByText('n’est pas encore configuré')).toBeVisible();
	await page.goto('/reglages/email');
	await field(/^Serveur SMTP/).fill('localhost');
	await field(/^Adresse d’expédition/).fill('compta@example.org');
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toContainText('enregistrés');
	await accessible();
	await page.goto('/reglages/utilisateurs');
	await page.getByRole('link', { name: 'Inviter une personne' }).click();
	await expect(button('Envoyer l’invitation')).toBeVisible();
	await expect(page.getByLabel('Ventes : caisse', { exact: true })).toHaveValue('none');
	await page.getByRole('checkbox', { name: /Accueil/ }).check();
	await expect(page.getByLabel('Ventes : caisse', { exact: true })).toHaveValue('limited');
	await accessible();
});

test('imports members, writes a message, tests it and sends it', async () => {
	test.setTimeout(300_000);
	await page.goto('/adherents/importer');
	// The year of the fixtures follows the clock
	const year = String(new Date().getFullYear());
	const csv = (name: string, content: string) => ({
		name,
		mimeType: 'text/csv',
		buffer: Buffer.from(content.replaceAll('2026', year))
	});
	await field('Liste des clients').setInputFiles(csv('clients.csv', clientsCsv));
	await field(/^Titres achetés/).setInputFiles(csv('titres.csv', titlesCsv));
	await field('Commandes d’une année').setInputFiles(csv('commandes.csv', ordersCsv));
	await button('Analyser').click();
	await expect(page.getByRole('heading', { name: 'Vérifier puis importer' })).toBeVisible();
	await expect(page.getByText('« Carte membre annuelle » : 2 personnes')).toBeVisible();
	await expect(page.getByLabel(/catégorie/i)).toHaveCount(0);
	await accessible();
	await button('Importer').click();
	await expect(page.getByText('Import terminé')).toBeVisible();

	await page.goto('/repertoire');
	await expect(page.getByRole('link', { name: /Alice/ }).first()).toBeVisible();
	await page.getByRole('link', { name: /Sam/ }).click();
	await page.getByRole('link', { name: 'Ajouter une cotisation ou licence' }).click();
	await field('Nature').selectOption('Licence');
	await field('Libellé').fill('Licence du guichet');
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByText('Licence du guichet').first()).toBeVisible();
	await page.goto('/repertoire');
	const quick = page.getByRole('link', { name: /^Adhérents à jour/ });
	await quick.click();
	await expect(quick).toHaveAttribute('aria-current', 'true');
	await expect(page.getByRole('link', { name: /Sam/ })).toHaveCount(0);
	await field('Rechercher', { exact: true }).fill('Chloé');
	await expect(page.getByRole('link', { name: /Alice/ })).toHaveCount(0);
	await expect(quick).toHaveAttribute('aria-current', 'true');
	await accessible();
	await field('Rechercher', { exact: true }).fill('');
	await expect(page.getByRole('link', { name: /Alice/ })).toBeVisible();
	await quick.click();
	await expect(page.getByRole('link', { name: /Sam/ })).toBeVisible();
	await page.getByText(/^Plus de filtres/).click();
	await button('Cotisation').click();
	await expect(field('Condition')).toBeFocused();
	await field('Carte membre annuelle').check();
	await expect(page.getByRole('link', { name: /Chloé/ })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Alice/ })).toBeVisible();
	await accessible();
	await button('Personne').click();
	await expect(page.getByText('cochez au moins une valeur')).toBeVisible();
	await button('Retirer le critère 2 : Personne').click();
	await expect(page.getByText('cochez au moins une valeur')).toHaveCount(0);
	// Enter searches, it does not press a button of the criteria
	await field('Rechercher', { exact: true }).fill('Bob');
	await field('Rechercher', { exact: true }).press('Enter');
	await expect(page.getByRole('link', { name: /Alice/ })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Bob/ })).toBeVisible();
	await expect(button(/^Retirer le critère/)).toHaveCount(1);
	await page.reload();
	await page.getByText('a une cotisation « Carte membre annuelle »').click();
	await expect(field('Carte membre annuelle')).toBeChecked();
	await accessible();
	await page.setViewportSize({ width: 320, height: 700 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	await page.setViewportSize({ width: 1280, height: 720 });

	await page.goto('/operations/cotisations');
	const imported = page.getByRole('row').filter({ hasText: 'Alice MARTIN' });
	await expect(imported).toContainText('Carte membre annuelle');
	await expect(imported).toContainText('OuiRésa');
	// The controls of the filter bar share one line
	const tops = await Promise.all(
		[
			field('Chercher', { exact: true }),
			field('Année', { exact: true }),
			field('Type', { exact: true }),
			field('Origine', { exact: true })
		].map(async (control) => Math.round((await control.boundingBox())!.y))
	);
	expect(new Set(tops).size).toBe(1);
	await field('Type', { exact: true }).selectOption('Carte membre estival');
	await expect(imported).toHaveCount(0);
	await expect(page.getByRole('row').filter({ hasText: 'Chloé DURAND' })).toBeVisible();
	await field('Type', { exact: true }).selectOption('Tous');
	await expect(imported).toBeVisible();
	await field('Origine', { exact: true }).selectOption('Fiche adhérent');
	await expect(page.getByText('Aucune cotisation ne correspond')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: /du registre des adhérents/ }).click();
	await expect(page.getByRole('link', { name: /^Adhérents à jour/ })).toHaveAttribute(
		'aria-current',
		'true'
	);

	await page.goto('/reglages/modules');
	await field('Communication par e-mail').check();
	await button('Enregistrer').click();
	await expect(page.getByRole('status')).toContainText('enregistr');

	await page.goto('/reglages/communication');
	await page.getByRole('link', { name: 'Ajouter une adresse' }).click();
	await accessible();
	await field('Nom affiché').fill('Secrétariat du club');
	await field('Adresse d’expédition').fill('secretariat@exemple.test');
	await button('Enregistrer').click();
	await page.getByRole('link', { name: 'Ajouter une adresse' }).click();
	await field('Nom affiché').fill('Stages');
	await field('Adresse d’expédition').fill('stages@exemple.test');
	await field('Adresse de réponse').fill('moniteurs@exemple.test');
	await field('Mot de passe de la boîte').fill('mot-de-passe-stages');
	await page.getByLabel('Seulement les personnes cochées').check();
	await button('Enregistrer').click();
	await expect(page.getByText('Cochez au moins une personne')).toBeVisible();
	await field('Mot de passe de la boîte').fill('mot-de-passe-stages');
	await page
		.getByRole('group', { name: 'Personnes autorisées' })
		.getByRole('checkbox')
		.first()
		.check();
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByRole('cell', { name: 'Sa propre boîte' })).toBeVisible();
	await page.getByRole('link', { name: 'Stages', exact: true }).click();
	await expect(field('Mot de passe de la boîte')).toHaveValue('');
	await expect(page.getByLabel('Oublier le mot de passe enregistré')).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Annuler' }).click();
	await expect(page.getByRole('cell', { name: 'stages@exemple.test' })).toBeVisible();
	await accessible();
	await page.getByRole('link', { name: 'Contrôler le domaine d’envoi' }).click();
	await accessible();
	await button('Lancer le contrôle').click();
	await expect(page.getByRole('heading', { name: 'exemple.test' })).toBeVisible();
	await accessible();
	await page.goto('/communication');
	await accessible();
	await button('Nouveau message').click();
	await page.getByRole('link', { name: 'Modifier le message' }).click();
	await field('Expéditeur').selectOption({ label: 'Stages <stages@exemple.test>' });
	await field('Objet').fill('Rentrée au club');
	await field('Signé par').fill('Le bureau');
	const shown = page.frameLocator('iframe[title="Aperçu du message"]');
	const editor = page.getByRole('textbox', { name: 'Message' });
	await editor.click();
	await editor.pressSequentially('Bonjour à tous');
	await page.keyboard.press('Enter');
	await editor.pressSequentially('La reprise a lieu ');
	await button('Gras').click();
	await editor.pressSequentially('samedi');
	await button('Gras').click();
	await expect(shown.locator('strong', { hasText: 'samedi' })).toBeVisible();
	await button('Bouton').click();
	await page.getByLabel('Texte du bouton').fill('Voir le programme');
	await page.getByLabel(/^Adresse/).fill('pas une adresse');
	await button('Appliquer').click();
	await expect(page.getByText('doit commencer par https://')).toBeVisible();
	await page.getByLabel(/^Adresse/).fill('https://exemple.test/programme');
	await button('Appliquer').click();
	await expect(shown.getByRole('link', { name: 'Voir le programme' })).toBeVisible();
	await button('Markdown').click();
	await expect(field('Message')).toHaveValue(
		/Bonjour à tous\n\nLa reprise a lieu \*\*samedi\*\*\n\n\[\[Voir le programme\|https:\/\/exemple\.test\/programme\]\]/
	);
	await field('Message').fill('> [!info] Un\n> [!info] Deux');
	await expect(shown.getByText('Deux')).toBeVisible();
	await button('Visuel').click();
	await expect(page.locator('[contenteditable] aside')).toHaveCount(2);
	await button('Markdown').click();
	await field('Message').fill(
		'## Bonjour\n\nLa reprise a lieu **samedi**.\n\n[[Voir le programme|https://exemple.test/programme]]'
	);
	await button('Visuel').click();
	await expect(page.locator('[contenteditable] h2')).toHaveText('Bonjour');
	await accessible();
	await button('Enregistrer').click();

	// The address is that of the draft only once the message is saved
	await expect(page.getByRole('link', { name: 'Choisir le public' })).toBeVisible();
	const draft = page.url();
	await page.goto('/communication/audiences');
	await expect(page.getByText('Aucune audience')).toBeVisible();
	await page.getByRole('link', { name: 'Nouvelle audience' }).click();
	await field(/^Nom de l’audience/).fill('Adhérents annuels');
	await expect(page.getByText('tout le monde, faute de critère')).toBeVisible();
	await button('Personne').click();
	await expect(page.getByText('cochez au moins une valeur')).toBeVisible();
	await button('Retirer le critère 1').click();
	await button('Cotisation').click();
	const first = page.getByRole('group', { name: 'Critère 1 : Cotisation' });
	await expect(first.getByLabel('Condition')).toBeFocused();
	await first.getByLabel('Carte membre annuelle').check();
	await first.getByLabel(`Année en cours (${year})`).check();
	await button('Achat').click();
	const second = page.getByRole('group', { name: 'Critère 2 : Achat' });
	await second.getByLabel('Condition').selectOption('N’a pas acheté');
	await second.getByLabel('Stage').check();
	await expect(page.getByText('1 adresse', { exact: true })).toBeVisible();
	await accessible();
	await button('Enregistrer').click();
	await page.getByRole('link', { name: 'Adhérents annuels' }).click();
	await expect(first.getByLabel('Carte membre annuelle')).toBeChecked();
	await expect(second.getByLabel('Condition')).toHaveValue('no');
	await accessible();

	await page.goto(draft);
	await page.getByRole('link', { name: 'Choisir le public' }).click();
	await accessible();
	const audience = page.getByRole('checkbox', { name: /^Adhérents annuels/ });
	await audience.check();
	// A list created on the way comes back ticked, with what was already chosen
	await button('Créer une liste').click();
	await field(/^Nom de la liste/).fill('Régate');
	await button('Créer la liste').click();
	const created = page.getByRole('checkbox', { name: /^Régate/ });
	await expect(created).toBeChecked();
	await expect(audience).toBeChecked();
	await created.uncheck();
	await button('Valider le public').click();
	await expect(page.getByRole('heading', { name: 'Vérifier les adresses' })).toBeVisible();
	await accessible();
	const familyRow = page.getByRole('checkbox', { name: 'Choisir famille@exemple.test' });
	await expect(button('Retirer de ce message')).toHaveCount(0);
	await familyRow.check();
	await expect(page.getByText('1 adresse cochée', { exact: true })).toBeVisible();
	await button('Mettre de côté…').click();
	await expect(field('Motif')).toBeVisible();
	await accessible();
	await button('Retirer de ce message').click();
	const removedCell = page.getByRole('cell', { name: /Retirée de ce message/ });
	await expect(removedCell).toBeVisible();
	await expect(familyRow).not.toBeChecked();
	await page.getByLabel('Tout cocher').check();
	await button('Remettre dans ce message').click();
	await expect(removedCell).toHaveCount(0);
	await button('J’ai vérifié les adresses').click();

	await page.getByRole('link', { name: 'Envoyer un test' }).click();
	await accessible();
	await button('Envoyer le test').click();
	await expect(page.getByText(/Test envoyé/)).toBeVisible();

	await page.getByRole('link', { name: 'Retour au message' }).click();
	await page.getByRole('link', { name: 'Envoyer…' }).click();
	await accessible();
	await button(/^Envoyer à \d+ adresses?$/).click();
	await expect(page.getByRole('heading', { name: 'Suivi de l’envoi' })).toBeVisible();
	await accessible();

	// A few people picked one by one, with an address that belongs to nobody known
	await page.goto('/communication/listes');
	await page.getByRole('link', { name: 'Nouvelle liste' }).click();
	await page.waitForLoadState('networkidle');
	await field(/^Nom de la liste/).fill('Bureau');
	const picker = page.getByRole('searchbox', { name: 'Chercher un contact à ajouter' });
	await picker.fill('Alice');
	await button(/^Ajouter Alice/).click();
	await expect(picker).toBeFocused();
	await expect(button(/^Retirer Alice/)).toBeVisible();
	await field('Ou saisir des adresses').fill('Dorvel <dorvel@exemple.test>');
	await accessible();
	await button('Créer la liste').click();
	await expect(page.getByRole('heading', { level: 1, name: 'Bureau' })).toBeVisible();
	await expect(page.getByRole('row').filter({ hasText: 'dorvel@exemple.test' })).toBeVisible();
	await accessible();
	await page.setViewportSize({ width: 320, height: 700 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	await page.setViewportSize({ width: 1280, height: 720 });
	await button('Écrire à cette liste').click();
	await expect(page.getByText('Bureau').first()).toBeVisible();
	await page.goto('/communication/listes');
	await page.getByRole('link', { name: 'Bureau', exact: true }).click();
	await button('Retirer Dorvel').click();
	await expect(page.getByText('dorvel@exemple.test')).toHaveCount(0);

	await page.goto('/communication/adresses');
	await button('Vérifier toutes les adresses').click();
	await expect(page.getByRole('status').first()).toContainText(/adresses vérifiées/);
	await page.goto('/communication/adresses/marquer');
	await field(/^Adresse e-mail/).fill('camille@gamil.com');
	await field(/^Motif/).selectOption('Faute de frappe probable');
	await button('Mettre de côté').click();
	await page.getByRole('link', { name: 'Modifier camille@gamil.com' }).click();
	await expect(field(/^Nouvelle adresse/)).toHaveValue('camille@gmail.com');
	await accessible();
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toContainText('camille@gmail.com');
	await expect(page.getByText('camille@gamil.com', { exact: true })).toHaveCount(0);

	for (const path of [
		'/communication/audiences',
		'/communication/audiences/nouvelle',
		'/communication/listes',
		'/communication/listes/nouvelle',
		'/communication/adresses',
		'/communication/adresses?filtre=name',
		'/communication/adresses/marquer',
		'/communication/adresses/desinscrire',
		'/repertoire/nouveau',
		'/repertoire/doublons',
		'/adherents/regles',
		'/reglages/communication'
	]) {
		await page.goto(path);
		await accessible();
	}
});

test('proposes remittances that only add up together and links them on request', async () => {
	await page.goto('/ventes/import');
	await page.getByRole('link', { name: 'Importer : Autre outil (format standard)' }).click();
	await field(/^Nom de l’outil/).fill('Billetterie');
	const csv = (name: string, rows: string[]) => ({
		name,
		mimeType: 'text/csv',
		buffer: Buffer.from(rows.join('\r\n'))
	});
	await field(/^Commandes/).setInputFiles(
		csv('commandes.csv', [
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
			'G1;01/06/2027;Ines Roche;;Stage;1;87;706;stage;;;GF1',
			'G2;01/06/2027;Jules Vidal;;Stage;1;87;706;stage;;;GF2'
		])
	);
	await field(/^Paiements/).setInputFiles(
		csv('paiements.csv', [
			'Commande;Facture;Date;Mode;Détail;Montant;Référence',
			'G1;GF1;01/06/2027;Carte bancaire;;87;',
			'G2;GF2;01/06/2027;Carte bancaire;;87;'
		])
	);
	await button('Analyser').click();
	await button('Importer les ventes').click();
	await expect(page.getByRole('status').first()).toContainText('2 ventes reprises');
	await page.goto('/banque');
	await page.getByRole('link', { name: 'Importer un relevé' }).click();
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve-juin.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				balance: '1674.00',
				lines: [
					['G1', '20270602', '110.00', 'REMISE CB 4567890 - NB0002/71'],
					['G2', '20270602', '64.00', 'REMISE CB 7890123 - NB0001/72']
				]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('2 opération(s) importée(s)');
	await page.goto('/banque/encaissements');
	const automatic = button('Rapprocher automatiquement');
	if (await automatic.isEnabled()) {
		await automatic.click();
		await expect(page.getByRole('status').first()).toContainText('rapprochées');
	}
	await expect(page.getByRole('heading', { name: 'À rapprocher ensemble' })).toBeVisible();
	await accessible();
	await field('Raison').selectOption({
		label: 'Une vente réglée en plusieurs transactions (deux cartes, deux terminaux)'
	});
	await button('Rapprocher ensemble').click();
	await expect(page.getByRole('status').first()).toContainText('2 remises rapprochées ensemble');
	await page.goto('/banque/operations?etat=rapprochee');
	await page.getByRole('link', { name: 'REMISE CB 7890123 - NB0001/72' }).click();
	await expect(page.getByText('Rapprochée avec la remise du')).toBeVisible();
	await expect(page.getByText(/Une vente réglée en plusieurs transactions/)).toBeVisible();
	await accessible();
});

test('proposes a remittance a few cents off and books the gap apart', async () => {
	await page.goto('/ventes/import');
	await page.getByRole('link', { name: 'Importer : Autre outil (format standard)' }).click();
	await field(/^Nom de l’outil/).fill('Billetterie');
	const csv = (name: string, rows: string[]) => ({
		name,
		mimeType: 'text/csv',
		buffer: Buffer.from(rows.join('\r\n'))
	});
	await field(/^Commandes/).setInputFiles(
		csv('commandes.csv', [
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
			'E1;12/10/2027;Lou Marin;;Stage;1;377;706;stage;;;EF1',
			'E2;12/10/2027;Max Perrin;;Stage;1;362.5;706;stage;;;EF2',
			'E3;12/10/2027;Noa Leroy;;Stage;1;185;706;stage;;;EF3'
		])
	);
	await field(/^Paiements/).setInputFiles(
		csv('paiements.csv', [
			'Commande;Facture;Date;Mode;Détail;Montant;Référence',
			'E1;EF1;12/10/2027;Carte bancaire;;377;',
			'E2;EF2;12/10/2027;Carte bancaire;;362.5;',
			'E3;EF3;12/10/2027;Carte bancaire;;185;'
		])
	);
	await button('Analyser').click();
	await button('Importer les ventes').click();
	await expect(page.getByRole('status').first()).toContainText('3 ventes reprises');
	await page.goto('/banque');
	await page.getByRole('link', { name: 'Importer un relevé' }).click();
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve-octobre.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				balance: '2598.00',
				lines: [['E1', '20271014', '924.00', 'REMISE CB 4567890 - NB0003/81']]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('1 opération(s) importée(s)');
	await page.goto('/banque/encaissements');
	const automatic = button('Rapprocher automatiquement');
	if (await automatic.isEnabled()) {
		await automatic.click();
		await expect(page.getByRole('status').first()).toContainText('rapprochées');
	}
	await expect(page.getByRole('heading', { name: 'À un écart près' })).toBeVisible();
	await expect(page.getByText('il manque en banque 0,50 €')).toBeVisible();
	await accessible();
	// Spaces pass the browser's check: the server's message stands under the field, as for any form
	await field(/^D’où vient l’écart/).fill('   ');
	await button('Rapprocher avec l’écart').click();
	await expect(page.getByText('Indiquez d’où vient l’écart.')).toBeVisible();
	await expect(field(/^D’où vient l’écart/)).toHaveAttribute('aria-invalid', 'true');
	await field(/^D’où vient l’écart/).fill('Ticket à 924,00 €, vente saisie à 924,50 €');
	await button('Rapprocher avec l’écart').click();
	await expect(page.getByRole('status').first()).toContainText('écart comptabilisé à part');
	// The form is gone with its button: the keyboard goes on from the page, not from the top of the document
	await expect(page.locator('#content')).toBeFocused();
	await page.goto('/banque/operations?etat=rapprochee');
	await page.getByRole('link', { name: 'REMISE CB 4567890 - NB0003/81' }).click();
	await expect(page.getByText(/vente saisie à 924,50 €/)).toBeVisible();
	await accessible();
});

test('tells two remittances apart when they are offered the same payment', async () => {
	await page.goto('/ventes/import');
	await page.getByRole('link', { name: 'Importer : Autre outil (format standard)' }).click();
	await field(/^Nom de l’outil/).fill('Billetterie');
	const csv = (name: string, rows: string[]) => ({
		name,
		mimeType: 'text/csv',
		buffer: Buffer.from(rows.join('\r\n'))
	});
	await field(/^Commandes/).setInputFiles(
		csv('commandes.csv', [
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
			'J1;10/01/2028;Zoé Garnier;;Stage;1;71.3;706;stage;;;JF1'
		])
	);
	await field(/^Paiements/).setInputFiles(
		csv('paiements.csv', [
			'Commande;Facture;Date;Mode;Détail;Montant;Référence',
			'J1;JF1;10/01/2028;Carte bancaire;;71.3;'
		])
	);
	await button('Analyser').click();
	await button('Importer les ventes').click();
	await expect(page.getByRole('status').first()).toContainText('1 vente');
	await page.goto('/banque');
	await page.getByRole('link', { name: 'Importer un relevé' }).click();
	await field(/^Relevé bancaire/).setInputFiles({
		name: 'releve-fevrier.ofx',
		mimeType: 'application/x-ofx',
		buffer: Buffer.from(
			statement({
				balance: '2740.60',
				lines: [
					['RJ1', '20280210', '71.30', 'REMISE CB 7418529 - NB0001/91'],
					['RJ2', '20280221', '71.30', 'REMISE CB 7418529 - NB0001/92']
				]
			})
		)
	});
	await button('Importer le relevé').click();
	await expect(page.getByRole('status')).toContainText('2 opération(s) importée(s)');
	await page.goto('/banque/encaissements');
	const automatic = button('Rapprocher automatiquement');
	if (await automatic.isEnabled()) {
		await automatic.click();
		await expect(page.getByRole('status').first()).toContainText('rapprochées');
	}
	const first = page.locator('form').filter({ hasText: 'REMISE CB 7418529 - NB0001/91' });
	await expect(
		first.getByText('Les mêmes paiements sont proposés pour une autre remise')
	).toBeVisible();
	await expect(
		page.locator('form').filter({ hasText: 'REMISE CB 7418529 - NB0001/92' })
	).toContainText('les deux ne peuvent pas être justes ensemble');
	await accessible();
	await first.getByRole('button', { name: 'Rapprocher' }).click();
	await expect(page.getByRole('status').first()).toContainText('Opération rapprochée');
	await expect(
		page.locator('form').filter({ hasText: 'REMISE CB 7418529 - NB0001/92' })
	).toHaveCount(0);
	await expect(page.getByText('Les mêmes paiements sont proposés')).toHaveCount(0);
	await page.goto('/banque/operations?etat=rapprochee');
	await expect(page.getByRole('link', { name: 'REMISE CB 7418529 - NB0001/91' })).toBeVisible();
});

test('offers a password reset without revealing accounts', async () => {
	// The slowest runners need more than the default to sign out, load the form and send it
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.getByRole('banner').locator('details').last().locator('summary').click();
	await button('Se déconnecter').click();
	// Typed once the page is alive: a value typed before it hydrates is taken as the form's start, so
	// the test would pass or not by the speed of the runner. Leaving the form must ask nothing either way
	await page.waitForLoadState('networkidle');
	// What is typed can be read before sending it
	await field(/^Mot de passe/).fill('un mot de passe');
	await expect(field(/^Mot de passe/)).toHaveAttribute('type', 'password');
	await button('Afficher le mot de passe').click();
	await expect(field(/^Mot de passe/)).toHaveAttribute('type', 'text');
	await button('Masquer le mot de passe').click();
	await expect(field(/^Mot de passe/)).toHaveAttribute('type', 'password');
	await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
	await expect(page).toHaveURL(/mot-de-passe-oublie/);
	await accessible();
	await field(/^Adresse e-mail/).fill('inconnu@example.org');
	await button('Envoyer le lien').click();
	await expect(page.getByRole('status')).toContainText('Si un compte correspond');
	await page.goto('/mot-de-passe/invalid');
	await expect(page.getByText('Ce lien n’est plus valable')).toBeVisible();
	await accessible();
});
