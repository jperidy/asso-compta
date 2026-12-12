<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/aide', 'Aide']} title={data.chapter.title} description={data.chapter.about} />

<div class="flex max-w-3xl flex-col gap-4">
	{#each data.chapter.sections as section (section.title)}
		<Card title={section.title}>
			{#if section.text}<p>{section.text}</p>{/if}
			{#if section.steps}
				<ol class="flex list-decimal flex-col gap-2 pl-6">
					{#each section.steps as step (step)}<li>{step}</li>{/each}
				</ol>
			{/if}
			{#if section.points}
				<ul class="flex list-disc flex-col gap-2 pl-6">
					{#each section.points as point (point)}<li>{point}</li>{/each}
				</ul>
			{/if}
			{#if section.link}
				<p class="print:hidden">
					<a class="text-primary-dark font-medium underline" href={section.link.href}>
						{section.link.label} →
					</a>
				</p>
			{/if}
		</Card>
	{/each}

	<nav class="flex flex-wrap justify-between gap-2 print:hidden" aria-label="Chapitres">
		{#if data.previous}
			<Button href="/aide/{data.previous.slug}" variant="secondary">
				← {data.previous.title}
			</Button>
		{:else}<span></span>{/if}
		{#if data.next}
			<Button href="/aide/{data.next.slug}">{data.next.title} →</Button>
		{/if}
	</nav>
</div>
