import React, { type FC } from 'react';

import datetime from 'scripts/datetime';
import { Title } from 'ui';

import type { DetailItem } from '../adapters/itemDetailsApi';

/** The programmes of a channel, by day. */
const ProgramGuide: FC<{ items: DetailItem[] }> = ({ items }) => {
    const groups: { label: string; items: DetailItem[] }[] = [];

    for (const entry of items) {
        const start = datetime.parseISO8601Date(entry.StartDate);
        const label = datetime.toLocaleDateString(start, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
        });
        const current = groups[groups.length - 1];
        if (current && current.label === label) {
            current.items.push(entry);
        } else {
            groups.push({ label, items: [entry] });
        }
    }

    return (
        <>
            {groups.map((group) => (
                <div key={group.label}>
                    <Title
                        kind='group'
                        data-detail-heading='programGuideSection'
                    >
                        {group.label}
                    </Title>
                    <ul>
                        {group.items.map((entry) => (
                            <li key={entry.Id} data-id={entry.Id}>
                                {entry.Name}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </>
    );
};

export default ProgramGuide;
