<script lang="ts" module>
	const paths = {
		home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
		receipt: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4',
		quote: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
		invoice: 'M7 3h7l5 5v13H7zM14 3v5h5M10 14l2 2 4-4',
		wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7V6a2 2 0 012-2h11v3M16 13.5h2',
		users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 4a4 4 0 010 7M18 14a7 7 0 014 7',
		chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
		settings:
			'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
		help: 'M12 22a10 10 0 100-20 10 10 0 000 20zM9.5 9a2.5 2.5 0 113.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
		upload: 'M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3',
		file: 'M7 3h7l5 5v13H7zM14 3v5h5',
		chevron: 'M6 9l6 6 6-6',
		menu: 'M4 6h16M4 12h16M4 18h16',
		logout: 'M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 8l-4 4 4 4M6 12h10',
		bank: 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',
		plus: 'M12 5v14M5 12h14',
		check: 'M5 12l5 5L20 7',
		calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
		box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
		bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4',
		book: 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 20a2 2 0 002 1h13v-3',
		grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
		card: 'M3 6h18v12H3zM3 10h18M7 15h4',
		mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
		search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
		bold: 'M7 4h6a4 4 0 010 8H7zM7 12h7a4 4 0 010 8H7z',
		italic: 'M10 4h8M6 20h8M15 4L9 20',
		heading: 'M6 4v16M18 4v16M6 12h12',
		listBullets: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
		listNumbers: 'M10 6h10M10 12h10M10 18h10M4 4.5l1.5-1V9M3.5 13.5h3l-3 4h3',
		link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
		buttonBlock: 'M3 8h18v8H3zM8 12h8',
		callout: 'M3 5h18v14H3zM3 5v14M8 10h9M8 14h6',
		blockquote: 'M5 6v12M9 9h10M9 13h8'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let { name, class: classes = 'size-5' }: { name: IconName; class?: string } = $props();
</script>

<svg
	class="shrink-0 {classes}"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={paths[name]} />
</svg>
