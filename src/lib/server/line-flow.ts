import { lineHref } from '#lib/domain/allocation';
import { localPath, originParam, withOrigin } from '#lib/domain/navigation';
import { nextTodo } from './services/line-worklist';

/**
 * Where a form on a line of an expense ends: the page it came from, or, when asked for, the next line
 * of the same expense which still has something to do, with the way back kept.
 */
export async function afterLine(data: FormData, fallback: string) {
	const origin = localPath(data.get(originParam));
	if (data.get('next') !== 'line') return origin ?? fallback;
	const purchaseId = Number(data.get('purchaseId')) || 0;
	const position = Number(data.get('ligne')) || 0;
	const next = purchaseId ? await nextTodo(purchaseId, position) : null;
	if (!next) return origin ?? fallback;
	return withOrigin(lineHref(purchaseId, next), origin);
}
