declare global {
	namespace App {
		interface Locals {
			user: {
				id: number;
				email: string;
				name: string;
				access: string;
				timeAccess: string;
			} | null;
		}
	}
}

export {};
