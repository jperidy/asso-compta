<script lang="ts">
	import Icon from '#lib/components/ui/Icon.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { help } from '#lib/domain/help';
	import { manual } from '#lib/domain/manual';

	let { data } = $props();
</script>

<PageHeader title="Aide" description="Le manuel, puis les questions fréquentes." />

<section class="flex max-w-3xl flex-col gap-3">
	<h2>Manuel d’utilisation</h2>
	<p class="text-muted">Vous débutez ? Lisez « Pour commencer ».</p>
	<ol class="flex flex-col gap-2">
		{#each manual as chapter, index (chapter.slug)}
			<li>
				<a
					href="/aide/{chapter.slug}"
					class="border-line shadow-card flex items-center gap-3 rounded-2xl border bg-white p-4"
				>
					<span
						class="bg-primary-soft text-primary-dark grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold"
						aria-hidden="true"
					>
						{index + 1}
					</span>
					<span class="flex flex-col">
						<span class="font-medium">{chapter.title}</span>
						<span class="text-muted text-sm">{chapter.about}</span>
					</span>
				</a>
			</li>
		{/each}
	</ol>
</section>

{#each help as group (group.section)}
	<section class="flex max-w-3xl flex-col gap-3">
		<h2>{group.section}</h2>
		{#each group.items as item (item.question)}
			<details class="border-line shadow-card group rounded-2xl border bg-white">
				<summary
					class="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-medium"
				>
					{item.question}
					<Icon name="chevron" class="text-primary size-5 transition group-open:rotate-180" />
				</summary>
				<ol class="border-line flex flex-col gap-3 border-t p-4">
					{#each item.steps as step, index (step)}
						<li class="flex gap-3">
							<span
								class="bg-primary-soft text-primary-dark grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold"
							>
								{index + 1}
							</span>
							<span>{step}</span>
						</li>
					{/each}
				</ol>
			</details>
		{/each}
	</section>
{/each}

<p class="text-muted text-sm">Version {data.version} de l’application.</p>
