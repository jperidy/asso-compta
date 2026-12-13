import { randomUUID } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import type { Storage } from '.';

export interface S3Config {
	endpoint: string;
	bucket: string;
	region: string;
	accessKeyId: string;
	secretAccessKey: string;
}

export function s3(config: S3Config, send?: typeof fetch): Storage {
	const client = new AwsClient({
		accessKeyId: config.accessKeyId,
		secretAccessKey: config.secretAccessKey,
		region: config.region,
		service: 's3'
	});
	const bucket = `${config.endpoint.replace(/\/$/, '')}/${config.bucket}`;
	const request = async (url: string, init?: RequestInit) => {
		const signed = await client.sign(url, init);
		return (send ?? fetch)(signed);
	};
	const write = async (key: string, content: Buffer, mimeType: string) => {
		const init = {
			method: 'PUT',
			headers: { 'content-type': mimeType },
			body: new Uint8Array(content)
		};
		let response = await request(`${bucket}/${key}`, init);
		if (response.status === 404) {
			await request(bucket, { method: 'PUT' });
			response = await request(`${bucket}/${key}`, init);
		}
		if (!response.ok) throw new Error(`S3 upload failed: ${response.status}`);
		return key;
	};
	return {
		async put(name, content, mimeType) {
			const extension = /\.\w{1,8}$/.exec(name)?.[0].toLowerCase() ?? '';
			return write(`${randomUUID()}${extension}`, content, mimeType);
		},
		restore: write,
		async find(key) {
			const response = await request(`${bucket}/${encodeURIComponent(key)}`, { method: 'HEAD' });
			if (response.status === 404) return null;
			if (!response.ok) throw new Error(`S3 lookup failed: ${response.status}`);
			return key;
		},
		async get(key) {
			const response = await request(`${bucket}/${encodeURIComponent(key)}`);
			if (!response.ok) throw new Error(`S3 download failed: ${response.status}`);
			return Buffer.from(await response.arrayBuffer());
		}
	};
}
