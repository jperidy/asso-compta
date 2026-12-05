/** Tailwind classes shared by several elements; add the width where the control is used */
export const control =
	'min-h-10 rounded-lg border border-slate-500/80 bg-white px-3 py-2 shadow-xs transition hover:border-primary aria-invalid:border-red-700 [&:not(textarea)]:h-11';

export const fullControl = `${control} w-full`;

/** Button without its border colour, for variants that set their own */
export const buttonShape =
	'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2 font-medium shadow-xs transition';

export const button = `${buttonShape} border-slate-300`;

/** Label, control and help of neighbouring fields share the same rows inside a grid */
export const field =
	'row-span-3 grid min-w-0 grid-rows-subgrid content-start gap-y-1.5 [&>label]:self-end';
