import { db } from '../db';
import { BusinessError } from '../errors';
import type { CategoryKind, ContactKind } from '../generated/prisma/client';

export const getOrganization = () => db().organization.findUniqueOrThrow({ where: { id: 1 } });

export const listContacts = () =>
	db().contact.findMany({ orderBy: { name: 'asc' }, include: { defaultCategory: true } });

export interface ContactInput {
	name: string;
	kind: ContactKind;
	attention: string;
	address: string;
	zipCode: string;
	city: string;
	email: string;
	phone: string;
	siret: string;
	iban: string;
	notes: string;
	defaultCategoryId: number | null;
}

export async function saveContact(input: ContactInput, id?: number) {
	const duplicate = await db().contact.findFirst({
		where: { name: input.name, NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Un contact porte déjà ce nom.');
	return id
		? db().contact.update({ where: { id }, data: input })
		: db().contact.create({ data: input });
}

export const listCategories = (kind?: CategoryKind) =>
	db().category.findMany({ where: { kind, active: true }, orderBy: { label: 'asc' } });

export const listAccounts = () => db().account.findMany({ orderBy: { code: 'asc' } });

export async function addAccount(code: string, label: string) {
	if (!/^[1-8]\d{2,9}$/.test(code)) {
		throw new BusinessError('Le numéro doit compter 3 à 10 chiffres et commencer par 1 à 8.');
	}
	if (await db().account.findUnique({ where: { code } })) {
		throw new BusinessError('Ce numéro de compte existe déjà.');
	}
	const parents = Array.from({ length: code.length - 2 }, (_, i) => code.slice(0, i + 2));
	if (!(await db().account.findFirst({ where: { code: { in: parents } } }))) {
		throw new BusinessError('Aucun compte parent ne correspond à ce numéro.');
	}
	await db().account.create({ data: { code, label, custom: true } });
}

async function activeAccount(code: string) {
	const account = await db().account.findUnique({ where: { code } });
	if (!account?.active) throw new BusinessError(`Le compte ${code} n’existe pas ou est désactivé.`);
}

export async function setAccountActive(code: string, active: boolean) {
	if (!active && (await db().category.count({ where: { accountCode: code, active: true } }))) {
		throw new BusinessError('Ce compte est utilisé par une catégorie active.');
	}
	await db().account.update({ where: { code }, data: { active } });
}

export interface CategoryInput {
	label: string;
	kind: CategoryKind;
	accountCode: string;
	explanation: string;
	keywords: string;
	topic: string;
	onEquipment?: boolean;
}

async function ensureAccount(code: string, newLabel: string) {
	const exists = await db().account.findUnique({ where: { code } });
	if (!exists && newLabel) await addAccount(code, newLabel);
	await activeAccount(code);
}

export async function saveCategory(
	{
		newAccountLabel,
		active = true,
		...input
	}: CategoryInput & {
		newAccountLabel: string;
		active?: boolean;
	},
	id?: number
) {
	const duplicate = await db().category.findFirst({
		where: { label: input.label, NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Une catégorie porte déjà ce nom.');
	await ensureAccount(input.accountCode, newAccountLabel);
	const data = {
		...input,
		active,
		topic: input.kind === 'EXPENSE' ? input.topic : 'income',
		onEquipment:
			input.kind === 'EXPENSE' && !input.accountCode.startsWith('2') && Boolean(input.onEquipment),
		isAsset: input.accountCode.startsWith('2')
	};
	if (id) await db().category.update({ where: { id }, data });
	else await db().category.create({ data });
}
