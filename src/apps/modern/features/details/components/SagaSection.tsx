import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import type { Saga } from '../adapters/itemDetailsApi';
import { itemHref } from '../utils/links';
import DetailSection from './DetailSection';
import ItemCollectionGrid from './ItemCollectionGrid';

interface SagaSectionProps {
    /** The film of the page. */
    itemId?: string;
    saga?: Saga | null;
}

/** The films of the saga, in order, and a way to the one before and the one after. */
const SagaSection: FC<SagaSectionProps> = ({ itemId, saga }) => {
    if (!saga) return null;

    const index = saga.Films.findIndex((film) => film.Id === itemId);
    const previous = saga.Films[index - 1];
    const next = index < 0 ? undefined : saga.Films[index + 1];

    return (
        <DetailSection name='sagaSection' heading={saga.Name}>
            {previous || next ? (
                <nav className='rf-item-details__steps' aria-label={saga.Name}>
                    {previous ? (
                        <a href={itemHref(previous)} rel='prev'>
                            {globalize.translate(
                                'SagaPrevious',
                                previous.Name ?? ''
                            )}
                        </a>
                    ) : null}
                    {next ? (
                        <a href={itemHref(next)} rel='next'>
                            {globalize.translate('SagaNext', next.Name ?? '')}
                        </a>
                    ) : null}
                </nav>
            ) : null}
            <ItemCollectionGrid items={saga.Films} currentId={itemId} />
        </DetailSection>
    );
};

export default SagaSection;
