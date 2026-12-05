<script lang="ts">
	import { button } from './styles';
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';
	import Form from './Form.svelte';

	interface Props {
		label: string;
		explanation: string;
		/** Tells screen readers which item, when several share the label */
		context?: string;
		action: string;
		/** Hidden fields sent with the confirmation */
		children?: Snippet;
	}

	let { label, explanation, context, action, children }: Props = $props();
</script>

<details class="rounded-md">
	<summary class="{button} cursor-pointer bg-white text-red-800">
		{label}{#if context}<span class="sr-only"> : {context}</span>{/if}
	</summary>
	<Form {action} class="mt-2 flex flex-col items-start gap-2">
		<p>{explanation}</p>
		{@render children?.()}
		<Button variant="danger">Confirmer : {label.toLowerCase()}</Button>
	</Form>
</details>
