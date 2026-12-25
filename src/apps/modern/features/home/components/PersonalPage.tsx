import React, { type FC, type PropsWithChildren } from 'react';

import Page from 'components/Page';
import globalize from 'lib/globalize';
import { Title } from 'ui';

import { useHomeReturnPosition } from '../hooks/useHomeReturnPosition';

import '../../library/components/LibraryView.scss';

interface PersonalPageProps {
    id: string;
    /** The key of its title. */
    title: string;
}

/** A page of works the viewer chose, laid out like a library. */
const PersonalPage: FC<PropsWithChildren<PersonalPageProps>> = ({
    id,
    title,
    children
}) => {
    const returnRoot = useHomeReturnPosition();
    const name = globalize.translate(title);

    return (
        <Page id={id} title={name} className='mainAnimatedPage libraryPage'>
            <div
                ref={returnRoot}
                className='rf-library-view'
                data-rf-slot='library-composition'
            >
                <Title kind='page'>{name}</Title>
                {children}
            </div>
        </Page>
    );
};

export default PersonalPage;
