import React, { useMemo, useState, type FC } from 'react';
import DOMPurify from 'dompurify';
import markdownIt from 'markdown-it';

import { useSlotText } from 'hooks/useSlotText';

/**
 * The overview: markdown, sanitised by DOMPurify.
 *
 * The toggle is always there. Showing it only when the text overflows would take a measurement of
 * the laid-out page.
 */
const Overview: FC<{ markdown: string }> = ({ markdown }) => {
    const [expanded, setExpanded] = useState(false);
    // Both labels of the one toggle are slots, offered together in the Theme Studio.
    const expandLabel = useSlotText(
        'details.overview.expand.label',
        'ShowMore',
        undefined,
        'action'
    );
    const collapseLabel = useSlotText(
        'details.overview.collapse.label',
        'ShowLess',
        undefined,
        'action'
    );
    const label = expanded ? collapseLabel : expandLabel;

    const html = useMemo(
        () => DOMPurify.sanitize(markdownIt({ html: true }).render(markdown)),
        [markdown]
    );

    if (!html) return null;

    return (
        <>
            <div
                className={expanded ? undefined : 'rf-item-details__clamp'}
                // The content is server-authored markdown, sanitised by DOMPurify immediately above.
                // eslint-disable-next-line react/no-danger
                dangerouslySetInnerHTML={{ __html: html }}
            />
            <button
                type='button'
                className='rf-item-details__overview-toggle'
                data-rf-slot='button'
                data-rf-button='quiet'
                onClick={() => setExpanded(!expanded)}
                lang={label.langAttribute}
            >
                {label.text}
            </button>
        </>
    );
};

export default Overview;
