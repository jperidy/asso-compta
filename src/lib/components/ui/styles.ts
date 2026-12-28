/** Tailwind classes shared by several elements; add the width where the control is used */
export const control =
	'min-h-10 rounded-lg border border-slate-500/80 bg-white px-3 py-2 shadow-xs transition hover:border-primary aria-invalid:border-red-700 [&:not(textarea)]:h-11';

export const fullControl = `${control} w-full`;

/** A spinner after the label while the form of the button is being sent */
const sending =
	"data-busy:cursor-progress data-busy:opacity-75 data-busy:after:size-4 data-busy:after:shrink-0 data-busy:after:animate-spin data-busy:after:rounded-full data-busy:after:border-2 data-busy:after:border-current data-busy:after:border-r-transparent data-busy:after:content-[''] motion-reduce:data-busy:after:animate-none";

/** Button without its border colour, for variants that set their own */
export const buttonShape = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center rounded-lg border px-4 py-2 font-medium shadow-xs transition ${sending}`;

export const button = `${buttonShape} border-slate-300`;

/** A row of buttons; on a phone they stack and share the same width */
export const actions = 'flex flex-col gap-2 sm:flex-row sm:flex-wrap';

/** Label, control and help of neighbouring fields share the same rows inside a grid; elsewhere each has its own */
export const field =
	'row-span-3 grid min-w-0 grid-rows-[auto_auto_auto] content-start gap-y-1.5 [.grid>&]:grid-rows-subgrid [&>label]:self-end';

/** A square icon button of a formatting bar */
export const toolbarButton =
	'inline-flex size-10 cursor-pointer items-center justify-center rounded-md text-slate-700 transition hover:bg-slate-200 hover:text-slate-950';

/** Quick filters in a row, the current one filled in */
export const chip =
	'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 font-medium no-underline transition';
export const chipOn = 'border-primary bg-primary text-white';
export const chipOff = 'border-slate-300 bg-white text-primary-dark hover:bg-primary-soft';

/** A box to tick or a choice among several, drawn as a chip around its control */
const choiceChip =
	'flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5';
export const checkChip = `${choiceChip} has-checked:border-primary has-checked:bg-primary-soft border-slate-300 bg-white`;
/** The same on a colour that means something: the outline says it is chosen */
export const kindChip = `${choiceChip} has-checked:outline-primary border-transparent has-checked:font-semibold has-checked:outline-2 has-checked:outline-offset-2`;
