const format = (options: Intl.DateTimeFormatOptions) => {
	const formatter = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options });
	return (date: string) =>
		formatter
			.format(new Date(`${date}T12:00:00Z`))
			// The first of the month is an ordinal in French
			.replace(/(?<!\d)1(?= \p{L})/u, '1er');
};

const shortFormat = format({ day: 'numeric', month: 'short' });
const longFormat = format({ weekday: 'long', day: 'numeric', month: 'long' });

/** 6 avr. */
export const shortDay = (date: string) => (date ? shortFormat(date) : 'sans date');
/** mardi 6 avril */
export const longDay = (date: string) => (date ? longFormat(date) : 'sans date');
/** mardi 6 avril 2027 */
export const fullDay = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** mar. 6 */
export const weekdayDay = format({ weekday: 'short', day: 'numeric' });
/** avril 2027 */
export const monthName = format({ month: 'long', year: 'numeric' });

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
