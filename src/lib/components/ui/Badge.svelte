<script lang="ts">
	let {
		tone = 'neutral',
		text,
		title
	}: {
		tone?: 'neutral' | 'good' | 'warning' | 'bad' | 'info';
		text: string;
		title?: string;
	} = $props();

	const tones = {
		neutral: 'bg-gray-100 text-gray-900',
		good: 'bg-green-100 text-green-900',
		warning: 'bg-amber-100 text-amber-900',
		bad: 'bg-red-100 text-red-900',
		info: 'bg-blue-100 text-blue-900'
	};
</script>

<span
	{title}
	class="inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-sm font-medium {tones[tone]}"
>
	{text}
</span>
