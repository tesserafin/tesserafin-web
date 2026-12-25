import 'react';

declare module 'react' {
    // biome-ignore lint/correctness/noUnusedVariables: the declaration it extends has it.
    interface HTMLAttributes<T> {
        /** What a control is to a theme, and to the stylesheet that draws it. */
        'data-rf-slot'?: string;
    }
}
