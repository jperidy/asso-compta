import type { Config } from '../config';
import { storageKeyPattern, type Storage } from './index';

export function googleDrive(settings: Config['google'], request: typeof fetch = fetch): Storage {
	const call = async (url: string, init: RequestInit) => {
		const response = await request(url, init);
		if (!response.ok) throw new Error(`Google Drive request failed (${response.status})`);
		return response;
	};
	const authorization = async () => {
		const response = await call('https://oauth2.googleapis.com/token', {
			method: 'POST',
			body: new URLSearchParams({
				client_id: settings.clientId,
				client_secret: settings.clientSecret,
				refresh_token: settings.refreshToken,
				grant_type: 'refresh_token'
			})
		});
		const { access_token } = (await response.json()) as { access_token: string };
		return `Bearer ${access_token}`;
	};
	const upload = async (name: string, content: Buffer, mimeType: string) => {
		const form = new FormData();
		const metadata = { name, parents: settings.folderId ? [settings.folderId] : undefined };
		form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
		form.append('file', new Blob([new Uint8Array(content)], { type: mimeType }));
		const response = await call(
			'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
			{ method: 'POST', headers: { authorization: await authorization() }, body: form }
		);
		return ((await response.json()) as { id: string }).id;
	};
	// Drive chooses its own identifiers: a restored file keeps its former key as its name
	const find = async (key: string) => {
		if (!storageKeyPattern.test(key)) return null;
		const headers = { authorization: await authorization() };
		const direct = await request(
			`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(key)}?fields=id,trashed`,
			{ headers }
		);
		if (direct.ok) {
			const { trashed } = (await direct.json()) as { trashed?: boolean };
			if (!trashed) return key;
		} else if (direct.status !== 404) {
			throw new Error(`Google Drive request failed (${direct.status})`);
		}
		const folder = settings.folderId ? ` and '${settings.folderId}' in parents` : '';
		const query = new URLSearchParams({
			q: `name = '${key}' and trashed = false${folder}`,
			fields: 'files(id)'
		});
		const found = await call(`https://www.googleapis.com/drive/v3/files?${query}`, { headers });
		return ((await found.json()) as { files: { id: string }[] }).files[0]?.id ?? null;
	};
	const entries = async () => {
		const found: { id: string; name: string; createdTime?: string }[] = [];
		const folder = settings.folderId ? ` and '${settings.folderId}' in parents` : '';
		let pageToken = '';
		do {
			const query = new URLSearchParams({
				q: `trashed = false${folder}`,
				fields: 'nextPageToken,files(id,name,createdTime)',
				pageSize: '1000'
			});
			if (pageToken) query.set('pageToken', pageToken);
			const response = await call(`https://www.googleapis.com/drive/v3/files?${query}`, {
				headers: { authorization: await authorization() }
			});
			const answer = (await response.json()) as {
				files: { id: string; name: string; createdTime?: string }[];
				nextPageToken?: string;
			};
			found.push(...answer.files);
			pageToken = answer.nextPageToken ?? '';
		} while (pageToken);
		return found;
	};
	return {
		put: upload,
		find,
		restore: async (key, content, mimeType) => (await find(key)) ?? upload(key, content, mimeType),
		async get(key) {
			const response = await call(
				`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(key)}?alt=media`,
				{ headers: { authorization: await authorization() } }
			);
			return Buffer.from(await response.arrayBuffer());
		},
		list: async () => (await entries()).map(({ id, name }) => [id, name]),
		async backups() {
			return (await entries())
				.filter(({ name }) => /^sauvegarde-.+\.bak$/.test(name))
				.map(({ id, createdTime }) => ({ key: id, at: new Date(createdTime ?? 0) }));
		},
		// The bin, not an erasure: Drive keeps what is in it for 30 days
		async remove(key) {
			await call(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(key)}`, {
				method: 'PATCH',
				headers: { authorization: await authorization(), 'content-type': 'application/json' },
				body: JSON.stringify({ trashed: true })
			});
		},
		async open(key) {
			const response = await call(
				`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(key)}?alt=media`,
				{ headers: { authorization: await authorization() } }
			);
			if (!response.body) throw new Error('Google Drive sent no content');
			return response.body;
		}
	};
}
