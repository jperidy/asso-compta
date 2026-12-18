<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Signalements"
	description="Les problèmes signalés sur le matériel, par le QR code ou par l’équipe."
/>

<Card>
	{#if data.reports.length}
		<ul class="divide-line divide-y">
			{#each data.reports as report (report.id)}
				<li class="flex flex-col gap-3 py-4">
					<div>
						<p class="font-medium">
							<a href="/inventaire/{report.equipmentId}">{report.equipment.name}</a>
							<span class="text-muted text-sm">({report.equipment.reference})</span>
						</p>
						<p class="whitespace-pre-line">{report.description}</p>
						<p class="text-muted text-sm">
							Signalé le {formatDate(report.createdAt.toISOString().slice(0, 10))}
							{report.author ? `par ${report.author}` : ''}
						</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<Button
							href="/inventaire/maintenances/nouvelle?fiche={report.equipmentId}&signalement={report.id}&origine={encodeURIComponent(
								'/inventaire/signalements'
							)}"
							variant="secondary"
						>
							Planifier une maintenance<span class="sr-only"> : {report.equipment.name}</span>
						</Button>
						<Form class="flex flex-wrap gap-2">
							<input type="hidden" name="id" value={report.id} />
							<Button name="state" value="HANDLED" variant="secondary">
								C’est traité<span class="sr-only"> : {report.equipment.name}</span>
							</Button>
							<Button name="state" value="DISMISSED" variant="secondary">
								Écarter<span class="sr-only"> : {report.equipment.name}</span>
							</Button>
						</Form>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p>Aucun signalement en attente.</p>
	{/if}
</Card>
