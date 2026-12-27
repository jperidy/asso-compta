export interface Config {
	dataDir: string;
	databaseUrl: string;
	storageDriver: string;
	google: { clientId: string; clientSecret: string; refreshToken: string; folderId: string };
	s3: {
		endpoint: string;
		bucket: string;
		region: string;
		accessKeyId: string;
		secretAccessKey: string;
	};
	backupPassphrase: string;
	maintainerEmail: string;
	updateCheck: boolean;
	releasesUrl: string;
	/** Empty when the school holidays are not to be read */
	schoolCalendarUrl: string;
}

export function readConfig(env: Record<string, string | undefined> = process.env): Config {
	return {
		dataDir: env.DATA_DIR || './data',
		databaseUrl: env.DATABASE_URL || 'file:./data/app.sqlite',
		storageDriver: env.STORAGE_DRIVER || 'local',
		google: {
			clientId: env.GOOGLE_CLIENT_ID ?? '',
			clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
			refreshToken: env.GOOGLE_REFRESH_TOKEN ?? '',
			folderId: env.GOOGLE_DRIVE_FOLDER_ID ?? ''
		},
		s3: {
			endpoint: env.S3_ENDPOINT ?? '',
			bucket: env.S3_BUCKET || 'asso-compta',
			region: env.S3_REGION || 'us-east-1',
			accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
			secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? ''
		},
		backupPassphrase: env.BACKUP_PASSPHRASE ?? '',
		maintainerEmail: env.MAINTAINER_EMAIL ?? '',
		updateCheck: env.UPDATE_CHECK !== 'off',
		schoolCalendarUrl:
			env.SCHOOL_CALENDAR_URL === 'off'
				? ''
				: env.SCHOOL_CALENDAR_URL ||
					'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records',
		releasesUrl: env.RELEASES_URL || 'https://github.com/jperidy/asso-compta/releases'
	};
}
