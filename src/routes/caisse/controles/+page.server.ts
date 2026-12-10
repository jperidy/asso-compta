import { today } from '#lib/domain/dates';
import { cashControls } from '#lib/server/services/cash';

export const load = async () => ({ controls: await cashControls(today()) });
