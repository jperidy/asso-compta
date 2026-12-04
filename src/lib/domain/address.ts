const endpoint = 'https://data.geopf.fr/geocodage/search';

// The service answers HTTP 400 to very short queries
export const minimumQueryLength = 3;

export interface Address {
	label: string;
	address: string;
	zipCode: string;
	city: string;
}

export async function searchAddresses(
	query: string,
	signal?: AbortSignal,
	send: typeof fetch = fetch
): Promise<Address[]> {
	const wanted = query.trim();
	if (wanted.length < minimumQueryLength) return [];
	const parameters = new URLSearchParams({ q: wanted, index: 'address', limit: '5' });
	const response = await send(`${endpoint}?${parameters}`, { signal });
	if (!response.ok) throw new Error(`Address search failed: ${response.status}`);
	const { features } = (await response.json()) as {
		features: { properties: Record<string, string> }[];
	};
	return features.map(({ properties: p }) => ({
		label: p.label ?? '',
		address: p.name ?? '',
		zipCode: p.postcode ?? '',
		city: p.city ?? ''
	}));
}
