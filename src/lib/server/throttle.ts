const hits = new Map<string, number[]>();

/** Whether this key has not yet used up its `max` tries within `windowMs`; counts the try when it has not */
export function allowed(key: string, max: number, windowMs: number, now = Date.now()) {
	const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
	if (recent.length >= max) {
		hits.set(key, recent);
		return false;
	}
	hits.set(key, [...recent, now]);
	if (hits.size > 5000) {
		for (const [other, times] of hits) {
			if (times.every((at) => now - at >= windowMs)) hits.delete(other);
		}
	}
	return true;
}
