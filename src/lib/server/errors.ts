export class BusinessError extends Error {
	/** `field`: the name of the input to correct, when there is one */
	constructor(
		message: string,
		readonly field?: string
	) {
		super(message);
	}
}
