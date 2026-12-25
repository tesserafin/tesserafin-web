import React, { type FC } from 'react';
import {
    Link,
    URLSearchParamsInit,
    createSearchParams,
    useLocation,
    useNavigate,
    useSearchParams
} from 'react-router-dom';
import HeaderActionButton from 'components/toolbar/HeaderActionButton';
import HeaderSearch from 'components/toolbar/HeaderSearch';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

const getUrlParams = (
    searchParams: URLSearchParams,
    library?: { id?: string; collectionType?: string | null }
) => {
    const parentId =
        searchParams.get('parentId') ||
        searchParams.get('topParentId') ||
        library?.id;
    const collectionType =
        searchParams.get('collectionType') || library?.collectionType;
    const params: URLSearchParamsInit = {};

    if (parentId) {
        params.parentId = parentId;
    }

    if (collectionType) {
        params.collectionType = collectionType;
    }
    return params;
};

const SearchButton: FC<{ labelled?: boolean; embedded?: boolean }> = ({
    labelled,
    embedded
}) => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    // `/library/:libraryId` names its library in the path, not the query: without this the button
    // opened a global search from inside a movies or shows library (DEBT-WEB-1).
    // Read from the path rather than with `useMatch`, which put ~130 B of route matching on the
    // start-up bundle for one segment.
    const libraryId = /^\/library\/([^/]+)/.exec(location.pathname)?.[1];
    const { data: library } = useItem(libraryId);

    const isSearchPath = location.pathname === '/search';
    const search = createSearchParams(
        getUrlParams(
            searchParams,
            libraryId
                ? { id: libraryId, collectionType: library?.CollectionType }
                : undefined
        )
    );
    // The search route already has its own live editor. Keep a single input there.
    if (embedded && !isSearchPath) {
        return (
            <HeaderSearch
                key={location.key}
                label={globalize.translate('Search')}
                onSearch={(query) => {
                    if (query) search.set('query', query);
                    navigate({
                        pathname: '/search',
                        search: search.toString()
                    });
                }}
            />
        );
    }
    const createSearchLink = {
        pathname: '/search',
        search: search ? `?${search}` : undefined
    };

    return (
        <HeaderActionButton
            label={globalize.translate('Search')}
            labelled={labelled}
            icon={<Icon name='search' />}
            component={Link}
            disabled={isSearchPath}
            to={createSearchLink}
        />
    );
};

export default SearchButton;
