import Dialog from '@mui/material/Dialog';
import React, { type FC, type ReactNode, useId } from 'react';

import { Title } from '../Title/Title';

import './FilterDrawer.scss';

export interface FilterDrawerProps {
    /** Label of the button that opens the panel. */
    triggerLabel: string;
    title: string;
    closeLabel: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The controls the drawer takes out of the page. Rendered only while it is open. */
    children: ReactNode;
}

/**
 * The controls of a library in a dialog, for `presentation.page.library.filters: 'drawer'`. It stands
 * at the side, whatever the theme does with other dialogs: what one filters stays in sight. It is a
 * place for the controls, never a condition on what they do.
 */
export const FilterDrawer: FC<FilterDrawerProps> = ({
    triggerLabel,
    title,
    closeLabel,
    open,
    onOpenChange,
    children
}) => {
    const titleId = useId();

    return (
        <>
            <button
                type='button'
                className='rf-filter-drawer__trigger'
                data-rf-slot='button'
                data-rf-button='second'
                aria-haspopup='dialog'
                aria-expanded={open}
                onClick={() => onOpenChange(!open)}
            >
                {triggerLabel}
            </button>
            <Dialog
                open={open}
                onClose={() => onOpenChange(false)}
                aria-labelledby={titleId}
                slotProps={{
                    paper: {
                        className: 'rf-filter-drawer',
                        'data-rf-place': 'side'
                    }
                }}
            >
                <div className='rf-filter-drawer__header'>
                    <Title kind='dialog' id={titleId}>
                        {title}
                    </Title>
                    <button
                        type='button'
                        className='rf-filter-drawer__close'
                        data-rf-slot='button'
                        data-rf-button='second'
                        // biome-ignore lint/a11y/noAutofocus: a dialog takes the focus.
                        autoFocus
                        onClick={() => onOpenChange(false)}
                    >
                        {closeLabel}
                    </button>
                </div>
                <div className='rf-filter-drawer__body'>{children}</div>
            </Dialog>
        </>
    );
};

export default FilterDrawer;
