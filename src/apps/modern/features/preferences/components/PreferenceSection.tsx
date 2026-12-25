import React, { type FC, type ReactNode } from 'react';

import { Surface, Title } from 'ui';

import './PreferenceSection.scss';

interface PreferenceSectionProps {
    title: string;
    children: ReactNode;
}

/** The settings that go together, on a surface of their own. */
export const PreferenceSection: FC<PreferenceSectionProps> = ({
    title,
    children
}) => (
    <Surface className='rf-preference-section'>
        <Title kind='group' level={2}>
            {title}
        </Title>
        {children}
    </Surface>
);
