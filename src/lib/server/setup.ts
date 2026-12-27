import { appAccounts } from '#lib/domain/accounting';
import accounts from './chart/accounts.json';
import { assetCategories, expenseCategories, incomeCategories } from './chart/categories';
import { hashPassword } from './auth';
import { db } from './db';
import { BusinessError } from './errors';

const repairAccounts = ['6135', '6155', '6156'];

export const isInstalled = async () => (await db().user.count()) > 0;

export async function install(input: {
	organizationName: string;
	userName: string;
	email: string;
	password: string;
}) {
	if (await isInstalled()) throw new BusinessError('L’application est déjà configurée.');
	const passwordHash = await hashPassword(input.password);
	const category =
		(kind: 'EXPENSE' | 'INCOME', isAsset: boolean) =>
		([label, accountCode, topic, keywords, explanation]: (typeof expenseCategories)[number]) => ({
			label,
			accountCode,
			topic,
			keywords,
			explanation,
			kind,
			isAsset,
			onEquipment:
				kind === 'EXPENSE' &&
				!isAsset &&
				(topic === 'equipment' || repairAccounts.includes(accountCode))
		});
	await db().$transaction([
		db().organization.create({
			data: { id: 1, name: input.organizationName, disabledModules: 'temps,actions,comptoir' }
		}),
		db().account.createMany({
			data: [
				...(accounts as string[][])
					.filter(([code]) => code!.length >= 2)
					.map(([code, label]) => ({ code: code!, label: label! })),
				...Object.entries(appAccounts).map(([code, label]) => ({ code, label, custom: true }))
			]
		}),
		db().category.createMany({
			data: [
				...expenseCategories.map(category('EXPENSE', false)),
				...assetCategories.map(category('EXPENSE', true)),
				...incomeCategories.map(category('INCOME', false))
			]
		}),
		db().user.create({
			data: {
				name: input.userName,
				email: input.email.trim().toLowerCase(),
				passwordHash,
				role: 'ADMIN'
			}
		})
	]);
}
