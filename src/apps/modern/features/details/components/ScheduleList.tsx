import React, { type FC } from 'react';

import datetime from 'scripts/datetime';

import type { DetailItem } from '../adapters/itemDetailsApi';

/** Programmes to come, in the order the server gave them. */
const ScheduleList: FC<{ items: DetailItem[] }> = ({ items }) => (
    <ul className='rf-item-details__list'>
        {items.map((entry) => (
            <li key={entry.Id} data-id={entry.Id}>
                <span>{entry.Name}</span>
                {entry.StartDate ? (
                    <time dateTime={entry.StartDate as string}>
                        {datetime.toLocaleString(
                            datetime.parseISO8601Date(entry.StartDate)
                        )}
                    </time>
                ) : null}
            </li>
        ))}
    </ul>
);

export default ScheduleList;
