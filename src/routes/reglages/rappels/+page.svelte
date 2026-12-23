<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const command = $derived(`curl -fsS -H "Authorization: Bearer ${data.token}" ${data.address}`);
</script>

<PageHeader
	title="Rappels du soir"
	description="Notification envoyée sur le téléphone ou l’ordinateur des salariés qui n’ont pas saisi leur journée."
/>

<Card
	title="Tâche planifiée à créer sur l’hébergement"
	description="L’application n’a pas d’horloge : c’est l’hébergement qui l’appelle chaque soir. Sur o2switch : cPanel, « Tâches Cron », une fois par jour à l’heure voulue (par exemple 18 h 30), avec cette commande. Un deuxième appel le même jour n’envoie rien. Cet appel fait aussi la sauvegarde du jour si personne n’a utilisé l’application, et prévient les administrateurs par e-mail quand elle ne fonctionne plus."
>
	<p class="font-medium">Commande</p>
	<pre
		class="bg-surface overflow-x-auto rounded-lg p-3 text-sm break-all whitespace-pre-wrap">{command}</pre>
	<p class="text-muted text-sm">
		Gardez ce jeton pour vous : il permet de déclencher l’envoi. Chaque salarié active les
		notifications lui-même depuis « Mes heures », « Régler le rappel », sur chaque appareil voulu ;
		le navigateur demande alors son accord. Les notifications demandent une adresse en https.
	</p>
</Card>
