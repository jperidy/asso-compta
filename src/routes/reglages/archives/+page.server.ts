import { archiveKinds, type ArchiveKind } from '#lib/domain/archives';
import { date, action } from '#lib/server/forms';
import { archiveBefore, archiveSummary } from '#lib/server/services/archives';

export const load = async () => {
	const summary = await archiveSummary();
	return {
		summary: {
			...summary,
			byKind: summary.byKind.map((row) => ({
				...row,
				label: archiveKinds[row.kind as ArchiveKind] ?? row.kind
			}))
		}
	};
};

export const actions = {
	copy: action(async (data) => {
		const { added } = await archiveBefore(date.parse(data.get('before') ?? ''));
		return { done: added ? `${added} enregistrements copiés.` : 'Rien de nouveau à copier.' };
	})
};
