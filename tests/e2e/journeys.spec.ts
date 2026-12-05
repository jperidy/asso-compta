import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { statement } from '../fixtures/ofx';
import { starterCsv } from '../fixtures/starter';

test.describe.configure({ mode: 'serial' });

const password = 'end to end password';
let page: Page;

async function accessible() {
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

const button = (name: string | RegExp) => page.getByRole('button', { name });
const field = (name: string | RegExp) => page.getByLabel(name);

// Long lists are searched: type, then pick
async function choose(name: string | RegExp, option: string) {
	await field(name).fill(option);
	await page.getByRole('option', { name: option, exact: true }).click();
}

test.beforeAll(async ({ browser }) => {
	page = await (await browser.newContext()).newPage();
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
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tableau de bord');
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
	await accessible();

	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Factures à payer (1)' })).toBeVisible();
	await accessible();
	await page
		.getByRole('link', { name: /Station du port - Essence/ })
		.first()
		.click();
	await button('Marquer comme payée').click();
	await expect(page.getByRole('status')).toContainText('Paiement enregistré');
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
	await field('Désignation').first().fill('Initiation');
	await field('Quantité').first().fill('10');
	await field('Prix unitaire (€)').first().fill('22');
	await expect(page.getByText('Total 220,00').first()).toBeVisible();
	const preview = page.getByRole('complementary', { name: 'Aperçu du document' });
	await expect(preview).toContainText('Objet : Journée voile');
	await expect(preview).toContainText('École des Mouettes');
	await expect(preview).toContainText('29000 Quimper');
	await expect(preview).toContainText('Date de l’activité : 12/06/2027');
	await accessible();
	await expect(page.getByRole('heading', { name: /couvre-t-il les frais/ })).toBeVisible();
	await field(/^Carburant \(/).fill('500');
	await expect(page.getByText('Le montant ne couvre même pas les coûts.')).toBeVisible();
	await accessible();
	await button('Enregistrer et relire').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('brouillon');
	await accessible();
	await button('Valider et numéroter').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/D\d{4}-0001/);

	const pdf = await page.request.get(`${page.url()}/pdf`);
	expect(pdf.headers()['content-type']).toBe('application/pdf');

	await button('Transformer en facture').click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Facture');
	await button('Valider et numéroter').click();
	await button('Enregistrer le règlement').click();
	await expect(page.getByRole('status').first()).toContainText('Règlement enregistré');
	await accessible();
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

test('imports a bank statement and books what has no invoice', async () => {
	await page.goto('/banque');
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
	await page.getByRole('link', { name: /Opérations à traiter \(3\)/ }).click();
	await accessible();
	await page.getByRole('link', { name: 'FRAIS TENUE DE COMPTE' }).first().click();
	await accessible();
	await choose(/^Nature(?! [0-9])/, 'Dépense : Frais bancaires');
	await field(/Créer ensuite une règle/).check();
	await button('Classer l’opération').click();
	await expect(page.getByRole('status')).toContainText('Opération classée');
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
	await page.setViewportSize({ width: 320, height: 700 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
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
	await field('Nom du nouveau financeur').fill('Mairie');
	await field('Mots à reconnaître').fill('commune');
	await button('Ajouter').click();
	await expect(page.getByRole('status')).toContainText('Financeur enregistré');
	await accessible();
	await page.goto('/budget/natures');
	await accessible();
	await page.goto('/budget/investissements?depuis=2027');
	await accessible();
	await expect(page.getByRole('cell', { name: /Flotte Bateau/ })).toBeVisible();
});

test('exports for the accountant and backs up', async () => {
	await page.goto('/exports');
	await accessible();
	const download = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Télécharger l’archive complète' }).click();
	expect((await download).suggestedFilename()).toMatch(/\.zip$/);
	await page.goto('/reglages/sauvegardes');
	await button('Sauvegarder maintenant').click();
	await expect(page.getByRole('link', { name: /\.bak$/ })).toBeVisible();
	await accessible();
});

test('is accessible on the remaining pages', async () => {
	for (const path of [
		'/depenses',
		'/ventes?type=devis',
		'/ventes?type=factures',
		'/operations',
		'/contacts',
		'/contacts/nouveau',
		'/contacts/1',
		'/reglages',
		'/reglages/documents',
		'/reglages/prix',
		'/reglages/comptes',
		'/reglages/comptes?modifier=1',
		'/reglages/utilisateurs',
		'/aide'
	]) {
		await page.goto(path);
		await accessible();
	}
	await page.setViewportSize({ width: 320, height: 700 });
	for (const path of ['/', '/depenses/nouvelle', '/ventes/nouveau?type=devis']) {
		await page.goto(path);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow, path).toBeLessThanOrEqual(0);
	}
});

test('invites only once e-mail is configured', async () => {
	await page.goto('/reglages/utilisateurs');
	await expect(page.getByText('n’est pas encore configuré')).toBeVisible();
	await page.goto('/reglages/email');
	await field(/^Serveur SMTP/).fill('localhost');
	await field(/^Adresse d’expédition/).fill('compta@example.org');
	await button('Enregistrer').click();
	await expect(page.getByRole('status').first()).toContainText('enregistrés');
	await accessible();
	await page.goto('/reglages/utilisateurs');
	await expect(button('Envoyer l’invitation')).toBeVisible();
	await accessible();
});

test('offers a password reset without revealing accounts', async () => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await button('Se déconnecter').click();
	await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
	await accessible();
	await field(/^Adresse e-mail/).fill('inconnu@example.org');
	await button('Envoyer le lien').click();
	await expect(page.getByRole('status')).toContainText('Si un compte correspond');
	await page.goto('/mot-de-passe/invalid');
	await expect(page.getByText('Ce lien n’est plus valable')).toBeVisible();
	await accessible();
});
