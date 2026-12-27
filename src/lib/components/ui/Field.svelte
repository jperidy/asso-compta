<script lang="ts">
	import { field, fullControl } from './styles';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { formats, restrict, type FormatName } from '#lib/domain/validation';
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import SearchSelect from './SearchSelect.svelte';
	import { useMounted } from './mounted.svelte';
	import { placeholderFor } from '#lib/domain/placeholders';

	interface Props extends HTMLInputAttributes {
		label: string;
		name: string;
		hint?: string;
		options?: [value: string | number, label: string][];
		multiline?: boolean;
		rows?: number;
		format?: FormatName;
		/** Among several forms of a page with this field, the one sent: a hidden field and its value */
		scope?: [name: string, value: string];
		children?: Snippet;
	}

	let {
		label,
		name,
		hint,
		options,
		multiline,
		rows = 3,
		format,
		scope,
		value = $bindable(''),
		children,
		...rest
	}: Props = $props();

	// Longer lists get a search box
	const searchFrom = 10;
	const uid = $props.id();
	const mounted = useMounted();
	let revealed = $state(false);
	const hint_ = $derived(rest.placeholder ?? placeholderFor(name, format, rest.type ?? undefined));
	const sent = $derived(!scope || page.form?.values?.[scope[0]] === scope[1]);
	const error = $derived(sent ? (page.form?.errors?.[name] as string | undefined) : undefined);
	const submitted = $derived(sent ? (page.form?.values?.[name] as string | undefined) : undefined);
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
			{rows}
			placeholder={hint_}
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}>{current}</textarea
		>
	{:else}
		<div class="relative">
			<input
				{...rest}
				{@attach restrict(format)}
				type={rest.type === 'password' && revealed ? 'text' : rest.type}
				placeholder={hint_}
				inputmode={format ? formats[format].inputmode : rest.inputmode}
				pattern={format ? formats[format].pattern : rest.pattern}
				title={format ? formats[format].message : rest.title}
				id={uid}
				{name}
				class={[fullControl, rest.type === 'password' && mounted.current && 'pr-24']}
				value={rest.type === 'file' ? undefined : current}
				aria-invalid={error ? true : undefined}
				aria-describedby={describedBy}
				oninput={(event) => (value = event.currentTarget.value)}
			/>
			{#if rest.type === 'password' && mounted.current}
				<!-- Typing blind is how typos get into a password: let the person look -->
				<button
					type="button"
					class="text-primary-dark absolute inset-y-1 right-1 cursor-pointer rounded-md px-3 text-sm font-medium hover:bg-primary-soft"
					aria-label="{revealed ? 'Masquer' : 'Afficher'} le mot de passe"
					onclick={() => (revealed = !revealed)}
				>
					{revealed ? 'Masquer' : 'Afficher'}
				</button>
			{/if}
		</div>
	{/if}
	{#if hint || children || error}
		<div>
			{#if hint}<p id="{uid}-hint" class="text-muted text-sm">{hint}</p>{/if}
			{@render children?.()}
			{#if error}<p id="{uid}-error" class="text-sm font-medium text-red-800">{error}</p>{/if}
		</div>
	{:else}
		<!-- The help row is kept, so that neighbours line up -->
		<div></div>
	{/if}
</div>
