<script lang="ts">
	import { buttonShape } from './styles';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'primary' | 'secondary' | 'danger';
		href?: string;
		download?: boolean;
		children: Snippet;
	}

	let { variant = 'primary', href, download, children, ...rest }: Props = $props();

	const styles = {
		primary: 'border-primary bg-primary text-white hover:bg-primary-dark',
		secondary:
			'border-slate-300 bg-white text-primary-dark hover:border-primary hover:bg-primary-soft',
		danger: 'border-red-300 bg-white text-red-800 hover:bg-red-50'
	};
</script>

{#if href}
	<a
		{href}
		aria-label={rest['aria-label']}
		class="{buttonShape} {styles[variant]}"
		data-sveltekit-reload={download || undefined}
	>
		{@render children()}
	</a>
{:else}
	<button type="submit" {...rest} class="{buttonShape} {styles[variant]}">
		{@render children()}
	</button>
{/if}
