<script lang="ts">
	import EmployeeView from '#lib/components/worktime/EmployeeView.svelte';

	let { data, form } = $props();
</script>

<EmployeeView {data} {form} own />
