// Shows the evening reminder when the server wakes this worker: the push carries no content
self.addEventListener('push', (event) => {
	event.waitUntil(
		self.registration.showNotification('Pensez à saisir vos heures', {
			body: 'Votre journée de travail n’est pas encore saisie.',
			icon: '/app-icons/icon-192.png',
			tag: 'evening-hours',
			data: { url: '/mes-heures' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const url = event.notification.data?.url ?? '/mes-heures';
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
			const open = windows.find((each) => new URL(each.url).pathname === url);
			return open ? open.focus() : self.clients.openWindow(url);
		})
	);
});
