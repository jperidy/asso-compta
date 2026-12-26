/** Some payments of `pool`, likeliest first, of which an option takes `count` */
export interface JointNeed {
	pool: number[];
	count: number;
}

/** One way to explain some remittances (one, or two for a group), with the payments it takes */
export interface JointOption {
	creditIds: number[];
	needs: JointNeed[];
}

export interface JointNote {
	/** The other remittances whose proposals fit together in one way only, this one included */
	together: number[];
	/** Remittances whose proposals take the same payments, when not all of them can be explained */
	rivals: number[];
}

export interface JointResult {
	/** Per option: false when no best combination holds it while its remittances are explained otherwise */
	kept: boolean[];
	/** The payments each option takes in the single best combination, when there is one */
	assigned: Map<number, number[]>;
	notes: Map<number, JointNote>;
}

/** Above that, a remittance has too many options for every combination to be read */
const optionsPerCredit = 60;
const maxSolutions = 200;
const searchBudget = 200_000;

/** The payments taken so far: which need slot holds each one, found again by augmenting paths */
interface Assignment {
	slots: number[][];
	owner: Map<number, number>;
}

function place(state: Assignment, slot: number, seen: Set<number>): boolean {
	// A free payment first, the likeliest one: an earlier need keeps what it holds unless nothing else is left
	const free = state.slots[slot]!.find((payment) => !state.owner.has(payment));
	if (free !== undefined) {
		state.owner.set(free, slot);
		return true;
	}
	for (const payment of state.slots[slot]!) {
		if (seen.has(payment)) continue;
		seen.add(payment);
		const holder = state.owner.get(payment);
		if (holder === undefined || place(state, holder, seen)) {
			state.owner.set(payment, slot);
			return true;
		}
	}
	return false;
}

/** Adds the needs of an option, every payment once: false when the payments cannot cover them all together */
function add(state: Assignment, option: JointOption, slotsOf: number[][]) {
	const first = state.slots.length;
	const slots = [...state.slots];
	for (const need of option.needs) for (let n = 0; n < need.count; n++) slots.push(need.pool);
	const next: Assignment = { slots, owner: new Map(state.owner) };
	slotsOf.push(Array.from({ length: slots.length - first }, (_, index) => first + index));
	for (let slot = first; slot < slots.length; slot++) {
		if (!place(next, slot, new Set())) {
			slotsOf.pop();
			return null;
		}
	}
	return next;
}

/**
 * Remittances read one by one may each be offered a payment that another one also needs. Read together, the
 * combinations that explain the most remittances, each payment in one only, say which proposals can be true:
 * an option in none of them is dropped, a single combination is shown as the one, and remittances that cannot
 * all be explained are told apart as rivals. Only remittances that share payments are read together.
 */
export function solveJointly(options: JointOption[]): JointResult {
	const kept = options.map(() => true);
	const assigned = new Map<number, number[]>();
	const notes = new Map<number, JointNote>();

	const parent = new Map<number, number>();
	const find = (id: number): number => {
		const up = parent.get(id) ?? id;
		if (up === id) return id;
		const root = find(up);
		parent.set(id, root);
		return root;
	};
	const join = (a: number, b: number) => {
		const [x, y] = [find(a), find(b)];
		if (x !== y) parent.set(x, y);
	};
	const optionsOf = new Map<number, number[]>();
	const holderOf = new Map<number, number>();
	options.forEach((option, index) => {
		for (const credit of option.creditIds) {
			optionsOf.set(credit, [...(optionsOf.get(credit) ?? []), index]);
			join(credit, option.creditIds[0]!);
		}
		for (const need of option.needs) {
			for (const payment of need.pool) {
				const holder = holderOf.get(payment);
				if (holder === undefined) holderOf.set(payment, option.creditIds[0]!);
				else join(holder, option.creditIds[0]!);
			}
		}
	});
	const components = new Map<number, number[]>();
	for (const credit of optionsOf.keys()) {
		const root = find(credit);
		components.set(root, [...(components.get(root) ?? []), credit]);
	}

	for (const credits of components.values()) {
		if (credits.length < 2) continue;
		if (credits.some((credit) => optionsOf.get(credit)!.length > optionsPerCredit)) continue;
		const order = [...credits].sort(
			(a, b) => optionsOf.get(a)!.length - optionsOf.get(b)!.length || a - b
		);
		let best = -1;
		let solutions: number[][] = [];
		let steps = 0;
		let overflow = false;
		const walk = (
			at: number,
			decided: Set<number>,
			covered: number,
			chosen: number[],
			state: Assignment
		) => {
			if (overflow || steps++ > searchBudget) {
				overflow = true;
				return;
			}
			const open = order.length - at;
			if (covered + open < best) return;
			if (at === order.length) {
				if (covered > best) {
					best = covered;
					solutions = [];
				}
				if (solutions.length >= maxSolutions) overflow = true;
				else solutions.push([...chosen]);
				return;
			}
			const credit = order[at]!;
			if (decided.has(credit)) return walk(at + 1, decided, covered, chosen, state);
			for (const index of optionsOf.get(credit)!) {
				const option = options[index]!;
				if (option.creditIds.some((other) => other !== credit && decided.has(other))) continue;
				const next = add(state, option, []);
				if (!next) continue;
				const now = new Set(decided);
				option.creditIds.forEach((id) => now.add(id));
				chosen.push(index);
				walk(at + 1, now, covered + option.creditIds.length, chosen, next);
				chosen.pop();
			}
			const now = new Set(decided);
			now.add(credit);
			walk(at + 1, now, covered, chosen, state);
		};
		walk(0, new Set(), 0, [], { slots: [], owner: new Map() });
		if (overflow || best <= 0) continue;

		const inBest = new Set(solutions.flat());
		const alwaysCovered = new Set(
			credits.filter((credit) =>
				solutions.every((solution) =>
					solution.some((index) => options[index]!.creditIds.includes(credit))
				)
			)
		);
		const sometimesCovered = new Set(
			solutions.flatMap((solution) => solution.flatMap((index) => options[index]!.creditIds))
		);
		let dropped = 0;
		for (const credit of credits) {
			for (const index of optionsOf.get(credit)!) {
				if (inBest.has(index) || !kept[index]) continue;
				if (options[index]!.creditIds.every((id) => sometimesCovered.has(id))) {
					kept[index] = false;
					dropped++;
				}
			}
		}

		const allExplained = best === credits.length;
		if (solutions.length === 1 && allExplained) {
			const solution = solutions[0]!;
			const slotsOf: number[][] = [];
			let state: Assignment = { slots: [], owner: new Map() };
			for (const index of solution) state = add(state, options[index]!, slotsOf)!;
			const holder = new Map([...state.owner].map(([payment, slot]) => [slot, payment]));
			solution.forEach((index, position) =>
				assigned.set(
					index,
					slotsOf[position]!.map((slot) => holder.get(slot)!)
				)
			);
			// Said only when reading them together ruled out something they offered alone
			if (dropped)
				for (const credit of credits)
					notes.set(credit, { together: [...credits].sort((a, b) => a - b), rivals: [] });
			continue;
		}
		if (allExplained) continue;
		// Rivals: what the remaining options of two remittances both need, for a remittance not always explained
		const paymentsOf = (credit: number) =>
			new Set(
				optionsOf
					.get(credit)!
					.filter((index) => kept[index])
					.flatMap((index) => options[index]!.needs.flatMap((need) => need.pool))
			);
		const pools = new Map(credits.map((credit) => [credit, paymentsOf(credit)]));
		for (const credit of credits) {
			if (alwaysCovered.has(credit)) continue;
			const mine = pools.get(credit)!;
			const rivals = credits.filter(
				(other) => other !== credit && [...pools.get(other)!].some((payment) => mine.has(payment))
			);
			if (!rivals.length) continue;
			for (const other of [credit, ...rivals]) {
				const note = notes.get(other) ?? { together: [], rivals: [] };
				const met = other === credit ? rivals : [credit];
				note.rivals = [...new Set([...note.rivals, ...met])].sort((a, b) => a - b);
				notes.set(other, note);
			}
		}
	}
	return { kept, assigned, notes };
}
