import { json } from '@sveltejs/kit';
import { updateRun } from '#lib/server/self-update';

export const GET = () => {
	const run = updateRun();
	return json({ state: run?.state ?? null, log: run?.log ?? '' });
};
