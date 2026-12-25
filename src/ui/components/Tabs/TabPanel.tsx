import React, { type ComponentPropsWithRef, type FC, useState } from 'react';

import './TabPanel.scss';

export interface TabPanelProps extends ComponentPropsWithRef<'div'> {
    /** The tab it belongs to: another one is another part of the page. */
    tab: string;
    /** Where that tab is among the others: the next part comes from its side. */
    index: number;
}

/** What is under the `Tabs`. Another part of the page arrives as the theme chose: `presentation.motion.part`. */
export const TabPanel: FC<TabPanelProps> = ({ tab, index, ...rest }) => {
    // The first part comes with its page, and has no way of its own.
    const [shown, setShown] = useState({ tab, index, way: 0 });
    if (shown.tab !== tab || shown.index !== index) {
        // A tab that only moved, as others came or went before it, is the same part.
        const way =
            shown.tab === tab ? shown.way : Math.sign(index - shown.index);
        setShown({ tab, index, way });
    }
    return (
        <div
            role='tabpanel'
            {...rest}
            key={tab}
            data-rf-slot='tab-panel'
            data-rf-way={shown.way || undefined}
        />
    );
};

export default TabPanel;
