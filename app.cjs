// Passenger loads its startup file with require(), the SvelteKit server is an ES module
import('./build/index.js').catch((error) => {
	console.error(error);
	process.exit(1);
});
