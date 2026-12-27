import { withOrigin } from '#lib/domain/navigation';
import { here, origin } from '../origin';

const names: [RegExp, string][] = [
	[/^\/$/, 'Accueil'],
	[/^\/actions\/pilotage/, 'Pilotage'],
	[/^\/actions\/agenda\/./, 'Jour'],
	[/^\/actions\/agenda/, 'Agenda'],
	[/^\/actions\/planning/, 'Agenda et temps'],
	[/^\/actions\/evenements\/\d/, 'Événement'],
	[/^\/actions\/evenements/, 'Événements'],
	[/^\/actions\/resume/, 'Résumé de la semaine'],
	[/^\/actions\/fiche/, 'Action'],
	[/^\/actions\/personnes/, 'Personnes'],
	[/^\/actions/, 'Mon agenda'],
	[/^\/inventaire/, 'Matériel']
];

/** The way back: where the person came from, else the given page */
export function backLink(fallback: [href: string, label: string]): [string, string] {
	const from = origin();
	const name = from && names.find(([path]) => path.test(from))?.[1];
	return name ? [from, name] : fallback;
}

/** A task page that comes back here once done */
export const task = (href: string) => withOrigin(href, here());
