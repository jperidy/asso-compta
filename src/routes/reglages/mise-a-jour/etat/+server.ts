import { json } from '@sveltejs/kit';
import { updateRun } from '#lib/server/self-update';

export const GET = () => json({ state: updateRun()?.state ?? null });
