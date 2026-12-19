<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';

	let { data } = $props();

	type Mode = 'checking' | 'unsupported' | 'denied' | 'off' | 'on';
	let device = $state<Mode>('checking');
	let message = $state('');

	const supported = () =>
		'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

	const key = (value: string) => {
		const padded = value.replace(/-/g, '+').replace(/_/g, '/');
		return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
	};

	const tell = (mode: 'on' | 'off' | 'test', endpoint: string) =>
		fetch('/mes-heures/rappel/abonnement', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ endpoint, mode })
		});

	const current = async () => {
		const registration = await navigator.serviceWorker.getRegistration('/');
		return registration?.pushManager.getSubscription() ?? null;
	};

	$effect(() => {
		(async () => {
			if (!supported()) return (device = 'unsupported');
			if (Notification.permission === 'denied') return (device = 'denied');
			device = (await current()) ? 'on' : 'off';
		})();
	});

	async function enable() {
		message = '';
		try {
			const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
			await navigator.serviceWorker.ready;
			if ((await Notification.requestPermission()) !== 'granted') return (device = 'denied');
			const subscription =
				(await registration.pushManager.getSubscription()) ??
				(await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: key(data.publicKey)
				}));
			const answer = await tell('on', subscription.endpoint);
			if (!answer.ok) throw new Error('refused');
			device = 'on';
			message = 'Notifications activées sur cet appareil.';
		} catch {
			message =
				'Impossible d’activer les notifications ici. Elles demandent une adresse en https et un navigateur récent.';
		}
	}

	async function disable() {
		const subscription = await current();
		if (subscription) {
			await tell('off', subscription.endpoint);
			await subscription.unsubscribe();
		}
		device = 'off';
		message = 'Notifications désactivées sur cet appareil.';
	}

	async function test() {
		const subscription = await current();
		const answer = subscription && (await tell('test', subscription.endpoint));
		const result = answer?.ok ? ((await answer.json()) as { ok: boolean }) : { ok: false };
		message = result.ok
			? 'Notification de test envoyée : elle arrive dans quelques secondes.'
			: 'L’envoi du test a échoué.';
	}
</script>

<PageHeader back={['/mes-heures', 'Mes heures']} title="Rappel du soir" />

<Card
	description="Un rappel en fin de journée vous invite à saisir vos heures. Il ne part pas les jours de congé, d’absence ou sans travail prévu."
>
	<Form>
		<label class="flex items-center gap-3 font-medium">
			<input type="checkbox" name="reminder" checked={data.reminder} class="size-5" />
			Me rappeler de saisir ma journée
		</label>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/mes-heures" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card
	title="Notification sur cet appareil"
	description="Un message du navigateur s’affiche en fin de journée si votre journée n’est pas saisie. À activer sur chaque appareil (téléphone, ordinateur) où vous voulez le recevoir."
>
	{#if device === 'checking'}
		<p class="text-muted">Vérification…</p>
	{:else if device === 'unsupported'}
		<p>
			Ce navigateur ne sait pas recevoir de notifications. Sur iPhone, ajoutez d’abord l’application
			à l’écran d’accueil.
		</p>
	{:else if device === 'denied'}
		<p>
			Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur,
			puis revenez ici.
		</p>
	{:else if device === 'on'}
		<p>Les notifications sont <strong>activées</strong> sur cet appareil.</p>
		<div class="flex flex-wrap gap-2">
			<Button type="button" variant="secondary" onclick={test}>Envoyer un test</Button>
			<Button type="button" variant="secondary" onclick={disable}>
				Désactiver sur cet appareil
			</Button>
		</div>
	{:else}
		<p>Les notifications ne sont pas activées sur cet appareil.</p>
		<div><Button type="button" onclick={enable}>Activer les notifications</Button></div>
	{/if}
	<p role="status" class="text-muted">{message}</p>
</Card>
