<script lang="ts">
	import { addDays } from '#lib/domain/dates';
	import { shortDay } from '#lib/domain/day-names';
	import { weekStart } from '#lib/domain/worktime';
	import Button from '../ui/Button.svelte';

	let { week, today, path }: { week: string; today: string; path: string } = $props();

	const link = (date: string) => `${path}${path.includes('?') ? '&' : '?'}semaine=${date}`;
</script>

<nav aria-label="Semaine affichée" class="flex flex-wrap items-center gap-2">
	<Button href={link(addDays(week, -7))} variant="secondary" aria-label="Semaine précédente">
		‹
	</Button>
	<Button href={link(weekStart(today))} variant="secondary">Aujourd’hui</Button>
	<Button href={link(addDays(week, 7))} variant="secondary" aria-label="Semaine suivante">›</Button>
	<strong>Du {shortDay(week)} au {shortDay(addDays(week, 6))}</strong>
</nav>
