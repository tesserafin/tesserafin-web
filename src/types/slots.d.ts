import 'react';

declare module 'react' {
    // biome-ignore lint/correctness/noUnusedVariables: the declaration it extends has it.
    interface HTMLAttributes<T> {
        /** What a control is to a theme, and to the stylesheet that draws it. */
        'data-rf-slot'?: string;
        /** What a `title` is the title of. */
        'data-rf-title'?: string;
        /** Where a dialog stands, when it is not for the theme to say. */
        'data-rf-place'?: 'side';
    }
}
