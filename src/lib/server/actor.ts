import { AsyncLocalStorage } from 'node:async_hooks';

export interface Actor {
	id: number;
	name: string;
	access?: string;
}

const storage = new AsyncLocalStorage<Actor | null>();

export const runAs = <T>(actor: Actor | null, work: () => T) => storage.run(actor, work);

export const currentActor = () => storage.getStore() ?? null;
