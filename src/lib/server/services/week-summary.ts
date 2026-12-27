import {
	byDue,
	daysBetween,
	formatEffort,
	isLate,
	latenessText,
	isOpen,
	riskOf,
	waitText
} from '#lib/domain/actions';
import { addDays, today as currentDay } from '#lib/domain/dates';
import { capitalize, longDay, shortDay, weekdayDay } from '#lib/domain/day-names';
import { escapeHtml } from '#lib/domain/mail-markdown';
import { eventDates, eventStates } from '#lib/domain/team-events';
import { weekStart } from '#lib/domain/worktime';
import { db } from '../db';
import { disabledModules } from '../organization';
import { isEnabled } from '#lib/domain/modules';
import { bulkRefusal, deliver, isMailConfigured } from './mail';
import { markSummaryWeek, summaryWeekDone } from './push';
import { viewerOf } from './team';
import {
	isRelay,
	loadBoard,
	relayOf,
	seesTime,
	seenBy,
	type Board,
	type BoardAction,
	type BoardEvent
} from './team-board';
import { healthOf } from './team-events';

export interface SummaryLine {
	title: string;
	detail: string;
	/** Empty for someone without an account, who could not open it */
	href: string;
}

export interface WeekSummary {
	subject: string;
	greeting: string;
	/** Nothing in it: nothing is sent */
	sections: { title: string; lines: SummaryLine[]; more: string }[];
	/** Someone without an account answers the message instead of using the application */
	closing: string;
	replyTo: string;
}

const teamLines = 10;
/** Work without anyone is told to the direction this many days before */
const unassignedDays = 30;

/** What someone has to know on Monday morning, as they may see it */
export function weekSummary(board: Board, memberId: number): WeekSummary {
	const member = board.members.get(memberId)!;
	const seen = seenBy(board, viewerOf(member));
	const { today, viewer } = seen;
	const start = weekStart(today);
	const end = addDays(start, 6);
	const all = [...seen.actions.values()].sort(byDue);
	const late = (action: BoardAction) => isLate(action, today);
	const risk = (action: BoardAction) => riskOf(action, seen.around);
	const slotsOf = ({ slots }: BoardAction) =>
		slots.filter((slot) => slot.date >= today && slot.date <= end);
	const thisWeek = (action: BoardAction) =>
		(action.dueDate !== '' && action.dueDate <= end) ||
		slotsOf(action).length > 0 ||
		(action.status === 'WAIT' && action.remindDate !== '' && action.remindDate <= end);

	const lateness = (action: BoardAction) =>
		`${latenessText(action, today, seesTime(seen, action))}${
			action.status === 'WAIT' ? `, ${waitText(action, today)}` : ''
		}`;
	const when = (action: BoardAction) => {
		const slots = slotsOf(action);
		return [
			action.dueDate ? `pour le ${longDay(action.dueDate)}` : 'sans date',
			slots.length &&
				`travail placé ${slots.map((slot) => `${weekdayDay(slot.date)} (${formatEffort(slot.minutes)})`).join(', ')}`,
			action.status === 'WAIT' && waitText(action, today)
		]
			.filter(Boolean)
			.join(', ');
	};
	const nameOf = (action: BoardAction) =>
		action.responsibleId ? `${seen.members.get(action.responsibleId)?.name}, ` : '';
	const state = (action: BoardAction) =>
		nameOf(action) +
		(action.status === 'DONE'
			? `faite le ${shortDay(action.doneDate)}`
			: late(action)
				? lateness(action)
				: risk(action) || 'sans responsable');

	const line = (action: BoardAction, detail: string): SummaryLine => ({
		title: action.title,
		detail: capitalize(detail),
		href: member.hasAccount ? `/actions/fiche/${action.id}` : ''
	});
	const section = (
		title: string,
		actions: BoardAction[],
		detail: (action: BoardAction) => string
	) => ({ title, lines: actions.map((action) => line(action, detail(action))), more: '' });

	const mine = all.filter((action) => action.responsibleId === memberId && isOpen(action));
	const atRisk = mine.filter((action) => !late(action) && risk(action));
	const team = viewer.director
		? all.filter(
				(action) =>
					isOpen(action) &&
					action.responsibleId !== memberId &&
					!isRelay(seen, action) &&
					(late(action) ||
						risk(action) ||
						(!action.responsibleId &&
							action.dueDate !== '' &&
							action.dueDate <= addDays(today, unassignedDays)))
			)
		: [];
	const followed = all.filter(
		(action) =>
			action.watcherIds.includes(memberId) &&
			action.responsibleId !== memberId &&
			!(isOpen(action) && isRelay(seen, action)) &&
			((!viewer.director && (late(action) || risk(action))) ||
				(action.status === 'DONE' && action.doneDate >= addDays(today, -7)))
	);
	// Told once: since Monday of last week, when the former summary left
	const lately = (date: string) => date >= addDays(start, -7);
	const already = (action: BoardAction) => late(action) || risk(action) || thisWeek(action);
	const received = mine.filter((action) => lately(action.assignedOn) && !already(action));
	const moved = mine.filter(
		(action) => lately(action.movedOn) && !already(action) && !received.includes(action)
	);
	const handedOver = all.filter(
		(action) =>
			action.formerId === memberId && action.responsibleId !== memberId && lately(action.formerOn)
	);
	const relayed = all.filter(
		(action) =>
			isOpen(action) && isRelay(seen, action) && (late(action) || risk(action) || thisWeek(action))
	);
	const watch = [...seen.events.values()].filter(
		(event: BoardEvent) =>
			(viewer.director || event.responsibleId === memberId) &&
			['danger', 'watch', 'toClose'].includes(healthOf(seen, event).state)
	);

	// One person to answer when there is only one, else the direction passes the answers on
	const relays = new Set(
		mine
			.filter((action) => late(action) || risk(action) || thisWeek(action))
			.map((action) => relayOf(seen, action))
	);
	const [relay] = relays.size === 1 ? relays : [null];
	const lead = typeof relay === 'number' ? seen.members.get(relay) : undefined;
	const { title: teamTitle, lines } = section(
		'Équipe : en retard, à risque ou sans responsable',
		team,
		state
	);
	return {
		subject: `Vos actions du ${shortDay(start)} au ${shortDay(end)}`,
		greeting: `Bonjour ${member.name.split(' ')[0]},`,
		sections: [
			section('En retard', mine.filter(late), lateness),
			section('Risque de retard', atRisk, (action) =>
				action.status === 'WAIT' ? when(action) : `${when(action)}, ${risk(action)}`
			),
			section(
				'Prévu cette semaine',
				mine.filter((action) => !late(action) && !risk(action) && thisWeek(action)),
				when
			),
			section('Nouvelles actions qui vous sont confiées', received, when),
			section('Échéance changée', moved, when),
			section('Confiées à quelqu’un d’autre', handedOver, (action) =>
				action.responsibleId
					? `désormais à ${seen.members.get(action.responsibleId)?.name}`
					: 'sans responsable pour le moment'
			),
			{
				title: 'Événements à surveiller',
				lines: watch.map((event) => ({
					title: event.name,
					detail: `${eventStates[healthOf(seen, event).state].label}. ${eventDates(event)}`,
					href: member.hasAccount ? `/actions/evenements/${event.id}` : ''
				})),
				more: ''
			},
			section(
				'À suivre pour les personnes sans compte',
				relayed,
				(action) => nameOf(action) + (late(action) ? lateness(action) : when(action))
			),
			{
				title: teamTitle,
				lines: lines.slice(0, teamLines),
				more:
					lines.length > teamLines ? `Et ${lines.length - teamLines} de plus dans Pilotage.` : ''
			},
			section(
				viewer.director ? 'Actions suivies, faites depuis 7 jours' : 'Actions que vous suivez',
				followed,
				state
			)
		].filter((part) => part.lines.length),
		closing: member.hasAccount
			? ''
			: `Merci pour votre aide. Répondez simplement à cet e-mail : « c’est fait », « j’ai besoin d’aide », « je ne peux pas » ou « je ne veux plus recevoir ce résumé ». ${lead?.name ?? 'La direction'} recevra votre réponse.`,
		replyTo: lead?.email ?? ''
	};
}

export function summaryMail(summary: WeekSummary, address: string) {
	const footer = summary.closing || `Pour ne plus recevoir ce résumé : ${address}/actions/resume`;
	const text = [
		summary.greeting,
		...summary.sections.flatMap(({ title, lines, more }) => [
			'',
			title.toUpperCase(),
			...lines.flatMap((line) => [
				`- ${line.title}`,
				`  ${line.detail}`,
				...(line.href ? [`  ${address}${line.href}`] : [])
			]),
			...(more ? [more] : [])
		]),
		'',
		footer
	].join('\n');
	const titleOf = ({ title, href }: SummaryLine) =>
		href
			? `<a href="${escapeHtml(address + href)}">${escapeHtml(title)}</a>`
			: `<strong>${escapeHtml(title)}</strong>`;
	const parts = summary.sections.map(
		({ title, lines, more }) =>
			`<h2 style="font-size:18px;margin:24px 0 8px">${escapeHtml(title)}</h2><ul style="padding-left:20px;margin:0">${lines
				.map(
					(line) => `<li style="margin:0 0 8px">${titleOf(line)}<br>${escapeHtml(line.detail)}</li>`
				)
				.join('')}</ul>${more ? `<p>${escapeHtml(more)}</p>` : ''}`
	);
	const closing = summary.closing
		? escapeHtml(summary.closing)
		: `<a href="${escapeHtml(address)}/actions/resume">Ne plus recevoir ce résumé</a>`;
	const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(summary.subject)}</title></head><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;max-width:600px;margin:0 auto;padding:16px"><p>${escapeHtml(summary.greeting)}</p>${parts.join('')}<p style="margin-top:24px">${closing}</p></body></html>`;
	return { subject: summary.subject, text, html };
}

const hourInParis = (now: Date) =>
	Number(
		new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Europe/Paris',
			hour: '2-digit',
			hourCycle: 'h23'
		}).format(now)
	);

/** Monday from 7 o'clock, or Tuesday when Monday was missed; later, the week is too far gone */
export function isSummaryTime(now: Date) {
	const today = currentDay(now);
	const day = daysBetween(weekStart(today), today);
	return day === 1 || (day === 0 && hourInParis(now) >= 7);
}

/** What is kept of a summary: the week once sent, or how many times it failed and since when */
const failure = (week: string, tries: number, at: number) => `${week}!${tries}!${at}`;
const maxTries = 3;
const retryAfter = 60 * 60_000;
/** The call also sends the other e-mails: the rest leaves with the next one */
const budget = 40_000;

/** Never throws: the same call makes the backup and sends the reminders */
export async function sendWeeklySummaries(address: string, now = new Date()) {
	const result = { sent: 0, failed: 0 };
	try {
		if (isSummaryTime(now)) await sendDue(address, now, result);
	} catch (error) {
		console.error('The weekly summaries could not be sent', error);
	}
	return result;
}

/**
 * Each person is claimed before their message leaves, so that two calls at the same time send one. A
 * failure is tried again an hour later, and never holds the others back.
 */
async function sendDue(address: string, now: Date, result: { sent: number; failed: number }) {
	if (!isEnabled('/actions', await disabledModules())) return;
	const week = weekStart(currentDay(now));
	if ((await summaryWeekDone()) === week) return;
	if (bulkRefusal(address) || !(await isMailConfigured())) return;
	const board = await loadBoard(null, currentDay(now));
	const { email: office } = await db().organization.findUniqueOrThrow({
		where: { id: 1 },
		select: { email: true }
	});
	const kept = new Map(
		(await db().teamMember.findMany({ select: { id: true, summaryWeek: true } })).map((row) => [
			row.id,
			row.summaryWeek
		])
	);
	const started = Date.now();
	let pending = false;
	let inARow = 0;
	for (const member of board.members.values()) {
		if (!member.summary || !member.available || !member.email) continue;
		const before = kept.get(member.id) ?? '';
		if (before === week) continue;
		const [failedWeek, tries, at] = before.split('!');
		const failures = failedWeek === week ? Number(tries) : 0;
		if (failures >= maxTries) continue;
		if (failures && now.getTime() - Number(at) < retryAfter) {
			pending = true;
			continue;
		}
		if (inARow >= maxTries || Date.now() - started > budget) {
			pending = true;
			break;
		}
		const claim = (from: string, to: string) =>
			db().teamMember.updateMany({
				where: { id: member.id, summaryWeek: from },
				data: { summaryWeek: to }
			});
		try {
			const summary = weekSummary(board, member.id);
			if (!summary.sections.length) continue;
			if (!(await claim(before, week)).count) {
				pending = true;
				continue;
			}
			const answer = await deliver({
				to: member.email,
				...summaryMail(summary, address),
				headers: { 'Auto-Submitted': 'auto-generated' },
				...(!member.hasAccount && { replyTo: summary.replyTo || office || undefined })
			});
			if ('messageId' in answer) {
				result.sent++;
				inARow = 0;
				continue;
			}
			console.error('A weekly summary could not be sent', answer.message);
			if (answer.senderRefused || answer.unreachable) {
				await claim(week, before);
				result.failed++;
				pending = true;
				break;
			}
			await claim(week, failure(week, failures + 1, now.getTime()));
		} catch (error) {
			console.error('A weekly summary could not be written', error);
		}
		result.failed++;
		inARow++;
		pending = true;
	}
	if (!pending) await markSummaryWeek(week);
}
