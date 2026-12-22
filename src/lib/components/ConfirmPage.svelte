<script lang="ts">
	import type { Snippet } from 'svelte';
	import { actions } from './ui/styles';
	import Button from './ui/Button.svelte';
	import Card from './ui/Card.svelte';
	import Form from './ui/Form.svelte';
	import PageHeader from './ui/PageHeader.svelte';

	interface Props {
		back: [href: string, label: string];
		title: string;
		/** What the person is about to act on */
		subject: string;
		/** What happens, and what does not: this is what the confirmation is for */
		consequences: string[];
		confirm: string;
		/** Fields sent with the confirmation */
		children?: Snippet;
	}

	let { back, title, subject, consequences, confirm, children }: Props = $props();
</script>

<PageHeader {back} {title} />

<Card title={subject}>
	<ul class="list-disc pl-5">
		{#each consequences as line (line)}
			<li>{line}</li>
		{/each}
	</ul>
	<Form>
		{@render children?.()}
		<div class={actions}>
			<Button variant="danger">{confirm}</Button>
			<Button href={back[0]} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
