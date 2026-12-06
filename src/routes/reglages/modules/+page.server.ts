import { modules, parseDisabled } from '#lib/domain/modules';
import { action } from '#lib/server/forms';
import { disabledModules, setDisabledModules } from '#lib/server/organization';

export const load = async () => ({ modules, disabled: await disabledModules() });

export const actions = {
	save: action(async (data) => {
		const enabled = new Set(data.getAll('module').map(String));
		const disabled = parseDisabled(modules.map((module) => module.id).join(',')).filter(
			(id) => !enabled.has(id)
		);
		await setDisabledModules(disabled);
		return { done: 'Modules enregistrés.' };
	})
};
