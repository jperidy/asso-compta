import type { Attachment } from 'svelte/attachments';

/** What is dragged: an action waiting, or its work already placed on a day */
export interface Dragged {
	id: string;
	/** Day it is taken from; empty for an action still to be placed */
	from: string;
	/** The person it belongs to; empty when anyone can receive it */
	member: string;
}

type Drop = (dragged: Dragged, target: { cell: string } | 'tray') => void;

interface Drag extends Dragged {
	element: HTMLElement;
	pointerId: number;
	touch: boolean;
	x: number;
	y: number;
	startX: number;
	startY: number;
	ghost?: HTMLElement;
	wait?: ReturnType<typeof setTimeout>;
}

const mouseSlack = 5;
const touchSlack = 8;
const pressDelay = 300;
const edge = 70;
const ghostClass = 'pointer-events-none fixed top-0 left-0 z-50 rotate-1 shadow-xl'.split(' ');

/**
 * Drag and drop for the mouse, and for a finger after a short press: before that, the page scrolls.
 * Elements carry `data-drag="id|from|member"`, days `data-cell="member|date"`, the list `data-tray`.
 * The « Placer » buttons do the same with the keyboard and without JavaScript.
 */
export const draggable =
	(drop: Drop): Attachment<HTMLElement> =>
	(root) => {
		let drag: Drag | null = null;
		const listen = new AbortController();
		const { signal } = listen;
		const targets = () => root.querySelectorAll<HTMLElement>('[data-cell], [data-tray]');
		const under = (x: number, y: number) =>
			document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-can]') ?? null;

		function accepts(target: HTMLElement, { from, member }: Dragged) {
			if (target.dataset.cell === undefined) return from !== '';
			const [person, date] = target.dataset.cell.split('|');
			return target.dataset.open === 'true' && date !== from && (!member || member === person);
		}

		function lift(current: Drag) {
			const box = current.element.getBoundingClientRect();
			const ghost = current.element.cloneNode(true) as HTMLElement;
			ghost.setAttribute('aria-hidden', 'true');
			ghost.classList.add(...ghostClass);
			ghost.style.width = `${Math.min(box.width, 260)}px`;
			document.body.append(ghost);
			current.ghost = ghost;
			current.element.dataset.lifted = '';
			for (const target of targets()) {
				if (accepts(target, current)) target.dataset.can = '';
			}
			requestAnimationFrame(follow);
		}

		function show({ x, y, ghost }: Drag) {
			ghost!.style.transform = `translate(${x + 10}px, ${y + 10}px)`;
			const over = under(x, y);
			for (const target of targets()) {
				if (target === over) target.dataset.over = '';
				else delete target.dataset.over;
			}
		}

		/** Near the top or the bottom of the screen, the page moves under the finger */
		function follow() {
			if (!drag?.ghost) return;
			if (drag.y < edge) scrollBy(0, -12);
			else if (drag.y > innerHeight - edge) scrollBy(0, 12);
			show(drag);
			requestAnimationFrame(follow);
		}

		const swallow = (event: Event) => {
			event.preventDefault();
			event.stopPropagation();
		};

		function end(dropped: boolean) {
			const current = drag;
			drag = null;
			if (!current) return;
			clearTimeout(current.wait);
			if (!current.ghost) return;
			const target = dropped ? under(current.x, current.y) : null;
			current.ghost.remove();
			delete current.element.dataset.lifted;
			for (const each of targets()) {
				delete each.dataset.can;
				delete each.dataset.over;
			}
			// The click that ends the gesture must not open the link under it
			addEventListener('click', swallow, true);
			setTimeout(() => removeEventListener('click', swallow, true), 50);
			if (!target) return;
			const { cell } = target.dataset;
			drop(current, cell === undefined ? 'tray' : { cell });
		}

		root.addEventListener(
			'pointerdown',
			(event) => {
				const from = event.target as HTMLElement;
				const element = from.closest<HTMLElement>('[data-drag]');
				if (!element || drag || event.button || from.closest('button, [data-still]')) return;
				const [id = '', date = '', member = ''] = element.dataset.drag!.split('|');
				const { clientX: x, clientY: y } = event;
				const touch = event.pointerType === 'touch';
				const current: Drag = {
					id,
					from: date,
					member,
					element,
					pointerId: event.pointerId,
					touch,
					x,
					y,
					startX: x,
					startY: y
				};
				drag = current;
				if (touch) current.wait = setTimeout(() => drag === current && lift(current), pressDelay);
			},
			{ signal }
		);
		addEventListener(
			'pointermove',
			(event) => {
				// A second finger changes nothing
				if (event.pointerId !== drag?.pointerId) return;
				drag.x = event.clientX;
				drag.y = event.clientY;
				const far = Math.hypot(drag.x - drag.startX, drag.y - drag.startY);
				if (drag.ghost) show(drag);
				else if (drag.touch) {
					if (far > touchSlack) end(false);
				} else if (far > mouseSlack) lift(drag);
			},
			{ signal }
		);
		const ends = (dropped: boolean) => (event: PointerEvent) =>
			event.pointerId === drag?.pointerId && end(dropped);
		addEventListener('pointerup', ends(true), { signal });
		addEventListener('pointercancel', ends(false), { signal });
		addEventListener('keydown', (event) => event.key === 'Escape' && end(false), { signal });
		root.addEventListener('touchmove', (event) => drag?.ghost && event.preventDefault(), {
			passive: false,
			signal
		});
		root.addEventListener('contextmenu', (event) => drag && event.preventDefault(), { signal });
		root.addEventListener(
			'dragstart',
			(event) => (event.target as HTMLElement).closest('[data-drag]') && event.preventDefault(),
			{ signal }
		);
		return () => {
			end(false);
			listen.abort();
		};
	};
