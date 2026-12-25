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

/** Label, control and help of neighbouring fields share the same rows inside a grid */
export const field =
	'row-span-3 grid min-w-0 grid-rows-subgrid content-start gap-y-1.5 [&>label]:self-end';

/** A square icon button of a formatting bar */
export const toolbarButton =
	'inline-flex size-10 cursor-pointer items-center justify-center rounded-md text-slate-700 transition hover:bg-slate-200 hover:text-slate-950';
