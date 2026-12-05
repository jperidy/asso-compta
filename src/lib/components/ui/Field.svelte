<script lang="ts">
	import { field, fullControl } from './styles';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { formats, restrict, type FormatName } from '#lib/domain/validation';
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import SearchSelect from './SearchSelect.svelte';

	interface Props extends HTMLInputAttributes {
		label: string;
		name: string;
		hint?: string;
		options?: [value: string | number, label: string][];
		multiline?: boolean;
		format?: FormatName;
		children?: Snippet;
	}

	let {
		label,
		name,
		hint,
		options,
		multiline,
		format,
		value = $bindable(''),
		children,
		...rest
	}: Props = $props();

	// Longer lists get a search box
	const searchFrom = 10;
	const uid = $props.id();
	const error = $derived(page.form?.errors?.[name] as string | undefined);
	const submitted = $derived(page.form?.values?.[name] as string | undefined);
	const current = $derived(browser ? (value ?? '') : (submitted ?? value ?? ''));
	const describedBy = $derived(
		[hint && `${uid}-hint`, error && `${uid}-error`].filter(Boolean).join(' ') || undefined
	);
</script>

<div class={field}>
	<label for={uid} class="text-sm font-medium">
		{label}{#if rest.required}<span class="text-muted font-normal">&nbsp;(obligatoire)</span>{/if}
	</label>
	{#if options && options.length > searchFrom}
		<SearchSelect
			id={uid}
			{name}
			{options}
			value={String(current)}
			onpick={(option) => (value = option)}
			required={rest.required}
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}
		/>
	{:else if options}
		<select
			id={uid}
			{name}
			class={fullControl}
			required={rest.required}
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}
			onchange={(event) => (value = event.currentTarget.value)}
			{@attach (select: HTMLSelectElement) => {
				// The browser ignores the "selected" attribute on options the user has already picked
				select.value = String(current);
			}}
		>
			{#each options as [option, text] (option)}
				<option value={option} selected={String(option) === String(current)}>{text}</option>
			{/each}
		</select>
	{:else if multiline}
		<textarea
			id={uid}
			{name}
			class={fullControl}
			rows="3"
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}>{current}</textarea
		>
	{:else}
		<input
			{...rest}
			{@attach restrict(format)}
			inputmode={format ? formats[format].inputmode : rest.inputmode}
			pattern={format ? formats[format].pattern : rest.pattern}
			title={format ? formats[format].message : rest.title}
			id={uid}
			{name}
			class={fullControl}
			value={rest.type === 'file' ? undefined : current}
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}
			oninput={(event) => (value = event.currentTarget.value)}
		/>
	{/if}
	<div>
		{#if hint}<p id="{uid}-hint" class="text-muted text-sm">{hint}</p>{/if}
		{@render children?.()}
		{#if error}<p id="{uid}-error" class="text-sm font-medium text-red-800">{error}</p>{/if}
	</div>
</div>
