<script lang="ts">
	import Button from './Button.svelte';
	import Form from './Form.svelte';

	let { label, explanation, action }: { label: string; explanation: string; action: string } =
		$props();
</script>

<details class="rounded-md">
	<summary class="button cursor-pointer bg-white text-red-800">{label}</summary>
	<Form {action} class="mt-2 flex flex-col items-start gap-2">
		<p>{explanation}</p>
		<Button variant="danger">Confirmer : {label.toLowerCase()}</Button>
	</Form>
</details>
