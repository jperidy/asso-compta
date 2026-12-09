import { describe, expect, it } from 'vitest';
import { connectors } from '#lib/domain/connectors';
import { expenseExample, bankExample, salesExample, starterExample } from '#lib/domain/examples';
import { parseExpenseExport } from '#lib/domain/expense-import';
import { parseOfx } from '#lib/domain/ofx';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { readStarter, starterKind } from '#lib/domain/starter';

describe('example files', () => {
	it('are read by the import they illustrate', () => {
		expect(parseOfx(bankExample[0]!.content)[0]?.lines).toHaveLength(2);
		const [expenses, reconciliation] = expenseExample;
		const parsed = parseExpenseExport(expenses!.content, '2027-12-31', reconciliation!.content);
		expect(parsed.rejected).toEqual([]);
		expect(parsed.expenses).toHaveLength(2);
		expect(new Set(starterExample.map((f) => starterKind(f.content))).size).toBe(5);
		for (const file of starterExample) expect(() => readStarter(file.content)).not.toThrow();
	});

	it('give sales that every connector accepts', () => {
		for (const connector of connectors) {
			const files = salesExample[connector.id] ?? salesExample.standard!;
			const contents = Object.fromEntries(
				connector.files.map((spec, index) => [spec.key, files[index]!.content])
			);
			const { sales, payments, invoiceLines } = connector.convert(contents);
			const exchange = parseSalesExchange(sales, payments, invoiceLines);
			expect(exchange.rejected, connector.id).toEqual([]);
			expect(exchange.sales.length, connector.id).toBeGreaterThan(0);
		}
	});
});
