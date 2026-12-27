import { error } from '@sveltejs/kit';
import { levelForPath, rank } from '#lib/domain/permissions';
import type { DirectoryScope } from './services/directory-list';

type User = { access: string } | null;
const reaches = (user: User, level: 'read' | 'limited' | 'write'): DirectoryScope => ({
	people: rank[levelForPath(user?.access, '/adherents')] >= rank[level],
	partners: rank[levelForPath(user?.access, '/contacts')] >= rank[level]
});

/** The parts of the directory a person may see, fill in, or change as a whole */
export const seenBy = (user: User) => reaches(user, 'read');
export const filledBy = (user: User) => reaches(user, 'limited');
export const changedBy = (user: User) => reaches(user, 'write');

/** Joining two records touches both parts */
export function requireBoth(scope: DirectoryScope) {
	if (!scope.people || !scope.partners)
		error(403, 'Il faut l’accès aux deux parties de l’application Contacts.');
}
