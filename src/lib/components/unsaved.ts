/** What a form holds, as text: two equal signatures mean nothing was changed */
export function signature(entries: Iterable<[string, FormDataEntryValue]>) {
	return [...entries]
		.map(
			([name, value]) =>
				`${name}=${typeof value === 'string' ? value : `${value.name}:${value.size}`}`
		)
		.join('\n');
}

interface Mark {
	saved: () => void;
}

const dirty = new Set<HTMLFormElement>();
const tracked = new Set<HTMLFormElement>();
const marks = new WeakMap<HTMLFormElement, Mark>();

export const hasUnsaved = () => dirty.size > 0;

/**
 * Svelte action: a form that someone has changed is unsaved until it is sent.
 * Not for a form that saves nothing (signing in, asking for a link): nothing is lost by leaving it.
 */
export function track(form: HTMLFormElement, enabled = true) {
	if (!enabled) return {};
	tracked.add(form);
	let initial = signature(new FormData(form));
	const update = () => {
		if (signature(new FormData(form)) === initial) dirty.delete(form);
		else dirty.add(form);
	};
	marks.set(form, {
		saved: () => {
			dirty.delete(form);
			initial = signature(new FormData(form));
		}
	});
	form.addEventListener('input', update);
	form.addEventListener('change', update);
	return {
		destroy() {
			form.removeEventListener('input', update);
			form.removeEventListener('change', update);
			dirty.delete(form);
			tracked.delete(form);
		}
	};
}

/** The form was saved: what it holds now is the reference */
export const markSaved = (form: HTMLFormElement) => marks.get(form)?.saved();

/** Someone chose to leave without saving */
export function discardUnsaved() {
	for (const form of [...dirty]) markSaved(form);
}

/** The page shows other values without having been remounted (another month, a cancelled entry): they are the reference */
export function resyncUnsaved() {
	for (const form of tracked) markSaved(form);
}
