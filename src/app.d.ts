import type { Role } from '#lib/server/generated/prisma/client';

declare global {
	namespace App {
		interface Locals {
			user: {
				id: number;
				email: string;
				name: string;
				role: Role;
				permissions: string;
				timeAccess: string;
			} | null;
		}
	}
}

export {};
