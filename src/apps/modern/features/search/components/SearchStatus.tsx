import visuallyHidden from '@mui/utils/visuallyHidden';
import React, { type FC } from 'react';
import { useDebounceValue } from 'usehooks-ts';

import globalize from 'lib/globalize';
import type { CollectionType } from 'lib/tesserafin-sdk';

import { useSearch } from '../api/useSearch';

/**
 * Once the results are drawn, and the viewer has stopped writing. Orca hears of so much at the moment they
 * appear that it passes over this.
 */
const PAUSE_MS = 800;

interface SearchStatusProps {
    parentId?: string;
    collectionType?: CollectionType;
    term: string;
}

/** Says how much was found: one writes in the field, and a screen reader stays there. */
const SearchStatus: FC<SearchStatusProps> = ({
    parentId,
    collectionType,
    term
}) => {
    const { data, isPlaceholderData } = useSearch(
        { parentId, collectionType },
        term
    );
    let said = '';
    if (term && data && !isPlaceholderData) {
        const count = data.reduce((sum, { items }) => sum + items.length, 0);
        said = count
            ? globalize.translate('SearchResultsCount', count)
            : globalize.translate('SearchResultsEmpty', term);
    }

    const [settled] = useDebounceValue(said, PAUSE_MS);

    return (
        <p role='status' style={visuallyHidden}>
            {settled}
        </p>
    );
};

export default SearchStatus;
