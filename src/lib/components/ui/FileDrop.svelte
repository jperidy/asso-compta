<script lang="ts">
	import { onDestroy } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		label: string;
		name: string;
		accept: string;
		hint?: string;
		multiple?: boolean;
		required?: boolean;
		camera?: boolean;
		/** Longest side, in pixels, pictures are reduced to before being sent */
		shrink?: number;
	}

	let { label, name, accept, hint, multiple, required, camera, shrink }: Props = $props();

	const uid = $props.id();
	let input = $state<HTMLInputElement>();
	let shot = $state<HTMLInputElement>();
	let over = $state(false);
	let selected = $state.raw<{ name: string; size: number; preview: string }[]>([]);

	const release = () => selected.forEach((f) => f.preview && URL.revokeObjectURL(f.preview));

	function show() {
		release();
		selected = [...(input?.files ?? [])].map((file) => ({
			name: file.name,
			size: Math.max(1, Math.round(file.size / 1024)),
			preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
		}));
	}

	// The phone camera hands its picture to the real field, which stays the one submitted
	function takeShot() {
		const file = shot?.files?.[0];
		if (!file || !input) return;
		const files = new DataTransfer();
		files.items.add(file);
		input.files = files.files;
		shot!.value = '';
		void chosen();
	}

	// Phone pictures weigh megabytes; without JavaScript, or if this fails, the original is sent
	async function chosen() {
		show();
		const file = input?.files?.[0];
		if (!shrink || multiple || !file?.type.startsWith('image/')) return;
		const image = await createImageBitmap(file).catch(() => null);
		if (!image) return;
		const scale = shrink / Math.max(image.width, image.height);
		if (scale >= 1 || input!.files?.[0] !== file) return;
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(image.width * scale);
		canvas.height = Math.round(image.height * scale);
		const context = canvas.getContext('2d')!;
		context.fillStyle = 'white';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
		if (!blob || input!.files?.[0] !== file) return;
		const files = new DataTransfer();
		const name = file.name.replace(/\.[^.]*$/, '') + '.jpg';
		files.items.add(new File([blob], name, { type: blob.type }));
		input!.files = files.files;
		show();
	}

	function clear() {
		input!.value = '';
		show();
	}

	onDestroy(release);
</script>

<div class="flex min-w-0 flex-col gap-2">
	<label for={uid} class="text-sm font-medium">
		{label}{#if required}<span class="text-muted font-normal">&nbsp;(obligatoire)</span>{/if}
	</label>
	<div
		class={[
			'focus-within:outline-accent relative flex flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center transition focus-within:outline-3',
			over ? 'border-primary bg-primary-soft' : 'bg-surface border-slate-400'
		]}
	>
		<Icon name="upload" class="text-primary size-7" />
		<p><strong>Glissez-déposez ici</strong> ou cliquez pour parcourir</p>
		{#if hint}<p id="{uid}-hint" class="text-muted text-sm">{hint}</p>{/if}
		<input
			bind:this={input}
			id={uid}
			type="file"
			{name}
			{accept}
			{multiple}
			{required}
			aria-describedby={hint ? `${uid}-hint` : undefined}
			class="absolute inset-0 cursor-pointer opacity-0"
			onchange={chosen}
			ondragenter={() => (over = true)}
			ondragleave={() => (over = false)}
			ondrop={() => (over = false)}
		/>
	</div>
	{#if camera}
		<input
			bind:this={shot}
			type="file"
			accept="image/*"
			capture="environment"
			tabindex="-1"
			aria-hidden="true"
			class="hidden"
			onchange={takeShot}
		/>
		<button
			type="button"
			class="border-primary text-primary hover:bg-primary-soft min-h-11 cursor-pointer self-stretch rounded-lg border px-3 py-2 font-medium sm:self-start"
			onclick={() => shot?.click()}
		>
			Prendre une photo avec l’appareil
		</button>
	{/if}
	<ul class="flex flex-col gap-2" aria-live="polite">
		{#each selected as file (file.name)}
			<li class="border-line flex items-center gap-3 rounded-lg border bg-white p-2">
				{#if file.preview}
					<img src={file.preview} alt="" class="size-14 rounded-md object-contain" />
				{:else}
					<Icon name="file" class="text-primary size-8" />
				{/if}
				<span class="min-w-0 flex-1 truncate">{file.name}</span>
				<span class="text-muted text-sm">{file.size} Ko</span>
				<Icon name="check" class="size-5 text-green-700" />
			</li>
		{/each}
	</ul>
	{#if selected.length}
		<button type="button" class="text-primary self-start text-sm underline" onclick={clear}>
			Retirer la sélection
		</button>
	{/if}
</div>
