import { capitalize, fullDay, longDay } from './day-names';
import {
	blockerOf,
	daysBetween,
	isLate,
	isOpen,
	plural,
	riskOf,
	waitText,
	type ActionFacts,
	type ActionNature,
	type Around
} from './actions';

export interface EventFacts {
	id: number;
	name: string;
	startDate: string;
	/** Empty for a single day */
	endDate: string;
	closedOn: string;
	cancelReason: string;
}

export const lastDay = (event: Pick<EventFacts, 'startDate' | 'endDate'>) =>
	event.endDate || event.startDate;

export const isEventOpen = (event: Pick<EventFacts, 'closedOn' | 'cancelReason'>) =>
	!event.closedOn && !event.cancelReason;

export const coversDay = (event: Pick<EventFacts, 'startDate' | 'endDate'>, date: string) =>
	date >= event.startDate && date <= lastDay(event);

export type EventState =
	'cancelled' | 'closed' | 'toClose' | 'empty' | 'ready' | 'onTime' | 'watch' | 'danger';

export const eventStates: Record<
	EventState,
	{ label: string; tone: 'neutral' | 'good' | 'warning' | 'bad' }
> = {
	cancelled: { label: 'Annulé', tone: 'neutral' },
	closed: { label: 'Terminé', tone: 'neutral' },
	toClose: { label: 'À clore', tone: 'warning' },
	empty: { label: 'Aucune action', tone: 'warning' },
	ready: { label: 'Prêt', tone: 'good' },
	onTime: { label: 'Dans les temps', tone: 'good' },
	watch: { label: 'À surveiller', tone: 'warning' },
	danger: { label: 'En danger', tone: 'bad' }
};

export interface Concern {
	actionId: number;
	text: string;
	serious: boolean;
}

/** Whether an event will be ready; only what comes before it counts */
export function eventHealth(event: EventFacts, actions: ActionFacts[], around: Around) {
	const { today, byId } = around;
	const kept = actions.filter((action) => action.status !== 'CANCELLED');
	const before = kept.filter((action) => !action.afterEvent);
	/** Called off by someone else than the direction, although the event cannot do without them */
	const dropped = actions.filter(
		(action) => action.status === 'CANCELLED' && action.required && !action.waived
	);
	const concerns = isEventOpen(event)
		? before
				.filter(isOpen)
				.flatMap((action) => concernOf(action, event, around) ?? [])
				.concat(
					dropped.map((action) => ({
						actionId: action.id,
						text: `« ${action.title} », indispensable, a été annulée`,
						serious: false
					}))
				)
				.sort((a, b) => Number(b.serious) - Number(a.serious))
		: [];
	const state = (): EventState => {
		if (event.cancelReason) return 'cancelled';
		if (event.closedOn) return 'closed';
		if (lastDay(event) < today) return 'toClose';
		if (!before.length && !dropped.length) return 'empty';
		if (!before.some(isOpen) && !dropped.length) return 'ready';
		return concerns.some((concern) => concern.serious)
			? 'danger'
			: concerns.length
				? 'watch'
				: 'onTime';
	};
	return {
		state: state(),
		concerns,
		before: before.map((action) => action.id),
		after: kept.filter((action) => action.afterEvent).map((action) => action.id),
		done: before.filter((action) => !isOpen(action)).length,
		dropped: dropped.map((action) => action.id)
	};

	function concernOf(action: ActionFacts, { startDate }: EventFacts, ctx: Around): Concern | null {
		const name = `« ${action.title} »`;
		const say = (text: string, serious = false) => ({ actionId: action.id, text, serious });
		const margin = action.dueDate ? daysBetween(action.dueDate, startDate) : null;
		if (isLate(action, today)) {
			const days = plural(daysBetween(action.dueDate, today), 'jour');
			return say(`${name} a ${days} de retard`, action.required);
		}
		if (margin !== null && margin < 0) {
			return say(`${name} se termine après le début de l’événement`, action.required);
		}
		if (!action.responsibleId) return say(`${name} n’a pas de responsable`);
		if (margin === null) return say(`${name} n’a pas de date`);
		if (action.status === 'WAIT') return say(`${name} : ${waitText(action, today)}`);
		const blocker = blockerOf(action, byId);
		if (blocker?.dueDate && blocker.dueDate > action.dueDate) {
			return say(`${name} attend une action qui finit plus tard`);
		}
		const risk = riskOf(action, ctx);
		if (risk) return say(`${name} : ${risk}`);
		if (action.required && margin < 2) {
			return say(`${name} finit ${margin ? 'la veille' : 'le jour même'}, sans marge`);
		}
		return null;
	}
}

export interface PlannedAction {
	title: string;
	description?: string;
	nature: ActionNature;
	/** Days from the event: negative before it */
	offset: number;
	estimatedMinutes: number;
	required: boolean;
	afterEvent: boolean;
	responsibleId?: number | null;
}

const step = (
	title: string,
	nature: ActionNature,
	offset: number,
	estimatedMinutes: number
): PlannedAction => ({
	title,
	nature,
	offset,
	estimatedMinutes,
	required: offset <= 0,
	afterEvent: offset > 0
});

/** Ready-made lists of actions; the due dates are counted from the day of the event */
export const eventTemplates: Record<string, { label: string; actions: PlannedAction[] }> = {
	saison: {
		label: 'Ouverture de saison',
		actions: [
			step('Vérifier les trousses de secours', 'MAINTENANCE', -15, 60),
			step('Réviser les moteurs', 'MAINTENANCE', -10, 360),
			step('Annoncer l’ouverture aux adhérents', 'COMMUNICATION', -7, 60),
			step('Remettre les bouées en place', 'MAINTENANCE', -2, 300)
		]
	},
	competition: {
		label: 'Compétition ou régate',
		actions: [
			step('Faire les déclarations et réserver le lieu', 'ORGANISATION', -44, 120),
			step('Publier l’annonce et ouvrir les inscriptions', 'COMMUNICATION', -29, 120),
			step('Recruter les bénévoles', 'ORGANISATION', -15, 180),
			step('Commander les lots et le ravitaillement', 'ORGANISATION', -12, 90),
			step('Contrôler le matériel de sécurité', 'MAINTENANCE', -8, 120),
			step('Faire le bilan', 'ORGANISATION', 7, 60)
		]
	},
	assemblee: {
		label: 'Assemblée générale',
		actions: [
			step('Réserver la salle', 'ORGANISATION', -56, 30),
			step('Arrêter les comptes à présenter', 'ORGANISATION', -28, 600),
			step('Rédiger le rapport d’activité', 'ORGANISATION', -21, 480),
			step('Envoyer les convocations', 'COMMUNICATION', -21, 60),
			step('Diffuser le compte rendu', 'COMMUNICATION', 14, 60)
		]
	}
};

export const offsetText = (offset: number) =>
	offset === 0
		? 'le jour même'
		: offset < 0
			? `${plural(-offset, 'jour')} avant`
			: `${plural(offset, 'jour')} après`;

export const eventDates = ({ startDate, endDate }: Pick<EventFacts, 'startDate' | 'endDate'>) =>
	endDate ? `Du ${longDay(startDate)} au ${fullDay(endDate)}` : capitalize(fullDay(startDate));
