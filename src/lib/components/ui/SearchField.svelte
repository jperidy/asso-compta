<script lang="ts">
	import { field, fullControl } from './styles';

	interface Props {
		label: string;
		placeholder: string;
		name?: string;
		value?: string;
	}

	let { label, placeholder, name = 'q', value = '' }: Props = $props();
	const uid = $props.id();
</script>

<!-- Built like Field, empty help row included, so that both line up in a filter bar -->
<div class="{field} sm:min-w-64">
	<label for={uid} class="text-sm font-medium">{label}</label>
	<input id={uid} type="search" {name} class={fullControl} {placeholder} defaultValue={value} />
	<div></div>
</div>
