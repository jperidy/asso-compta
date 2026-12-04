import type { Config } from '../config';
import type { Storage } from './index';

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
	return {
		async put(name, content, mimeType) {
			const form = new FormData();
			const metadata = { name, parents: settings.folderId ? [settings.folderId] : undefined };
			form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
			form.append('file', new Blob([new Uint8Array(content)], { type: mimeType }));
			const response = await call(
				'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
				{ method: 'POST', headers: { authorization: await authorization() }, body: form }
			);
			return ((await response.json()) as { id: string }).id;
		},
		async get(key) {
			const response = await call(
				`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(key)}?alt=media`,
				{ headers: { authorization: await authorization() } }
			);
			return Buffer.from(await response.arrayBuffer());
		}
	};
}
