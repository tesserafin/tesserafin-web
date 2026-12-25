import React, { type ComponentPropsWithRef, type FC } from 'react';

/** The level each kind has in the outline of a page, unless the page says another. */
const LEVELS = {
    page: 1,
    hero: 2,
    section: 2,
    dialog: 2,
    group: 3
} as const;

export interface TitleProps extends ComponentPropsWithRef<'h2'> {
    /** What it is the title of: a theme draws each kind its own way. */
    kind?: keyof typeof LEVELS;
    /** The page's business, never the theme's: a title drawn small is still an `h2`. */
    level?: 1 | 2 | 3;
}

/** A title, drawn by `Title.scss` from what the theme chose. */
export const Title: FC<TitleProps> = ({
    kind = 'section',
    level = LEVELS[kind],
    ...rest
}) => {
    const Heading = `h${level}` as 'h2';
    return <Heading {...rest} data-rf-slot='title' data-rf-title={kind} />;
};

export default Title;
