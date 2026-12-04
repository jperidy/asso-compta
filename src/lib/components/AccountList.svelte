<script lang="ts">
	let { chart }: { chart: { code: string; label: string }[] } = $props();
</script>

<datalist id="chart-accounts">
	{#each chart as account (account.code)}
		<option value={account.code}>{account.label}</option>
	{/each}
</datalist>
