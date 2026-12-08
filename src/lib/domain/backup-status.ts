export const formatMoment = (iso: string) =>
	new Intl.DateTimeFormat('fr-FR', {
		timeZone: 'Europe/Paris',
		dateStyle: 'long',
		timeStyle: 'short'
	}).format(new Date(iso));

/** The last attempt failed when no success came after it */
export const hasFailed = ({ succeededAt, failedAt }: { succeededAt?: string; failedAt?: string }) =>
	failedAt !== undefined && failedAt > (succeededAt ?? '');

/** Backup files are named after the moment they were made */
export const backupMoment = (name: string) =>
	formatMoment(name.replace(/^.*?(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d{3}Z).*$/, '$1:$2:$3.$4'));
