import { page } from '$app/state';
import { levelForPath } from '#lib/domain/permissions';

/** What the person may do on the application of the page being shown */
export const access = {
	get level() {
		return levelForPath(page.data.user?.access, page.url.pathname);
	},
	get write() {
		return this.level === 'write';
	},
	/** Complete or limited access: whoever may fill in what the application asks for */
	get contribute() {
		return this.level === 'write' || this.level === 'limited';
	},
	get limited() {
		return this.level === 'limited';
	}
};
