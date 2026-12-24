import React, {
    createContext,
    useContext,
    type FC,
    type ReactNode
} from 'react';

import type { ItemDetailsSection } from 'themes/platform/contract';
import { SectionTitle } from 'ui';

import type {
    DetailSectionColumn,
    DetailSectionName
} from '../constants/sections';

/**
 * Where the sections below are: in which family of the theme's recipe, and in which column. The
 * header of the page is in no family, and beside the poster.
 */
export const SectionPlace = createContext<{
    family?: ItemDetailsSection;
    column: DetailSectionColumn;
}>({ column: 'hero' });

interface DetailSectionProps {
    /** Rendered as `data-detail-section`. */
    name: DetailSectionName;
    /** Already translated. */
    heading?: string;
    /** The language of the heading, when it is not the one of the interface. */
    headingLang?: string;
    /** Names the section for assistive technology only. */
    headingHidden?: boolean;
    children?: ReactNode;
}

/**
 * One section of the page. `data-detail-section` names it for the style sheet and the tests: a theme
 * knows the families of `data-rf-slot` only.
 */
const DetailSection: FC<DetailSectionProps> = ({
    name,
    heading,
    headingLang,
    headingHidden,
    children
}) => {
    const { family, column } = useContext(SectionPlace);
    return (
        <section
            className='rf-item-details__section'
            data-detail-section={name}
            data-detail-slot={column}
            data-rf-slot={family}
            aria-label={heading && headingHidden ? heading : undefined}
        >
            {heading && !headingHidden ? (
                <SectionTitle
                    className='rf-item-details__section-title'
                    data-detail-heading={name}
                    lang={headingLang}
                >
                    {heading}
                </SectionTitle>
            ) : null}
            {children}
        </section>
    );
};

export default DetailSection;
