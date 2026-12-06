<script lang="ts">
	import { fullControl } from './styles';

	interface Props {
		label: string;
		placeholder: string;
		name?: string;
		value?: string;
	}

	let { label, placeholder, name = 'q', value = '' }: Props = $props();
</script>

<label class="flex min-w-64 flex-col gap-1">
	<span class="font-medium">{label}</span>
	<input type="search" {name} class={fullControl} {placeholder} defaultValue={value} />
</label>
