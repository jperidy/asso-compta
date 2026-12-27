/** Not every browser has it (iPhone): the page then simply stays in its window */
export const canFullScreen = () => document.fullscreenEnabled === true;

export async function enterFullScreen() {
	if (!canFullScreen() || document.fullscreenElement) return;
	await document.documentElement.requestFullscreen().catch(() => {});
}

export async function leaveFullScreen() {
	if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
}
