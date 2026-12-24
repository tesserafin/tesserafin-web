import React, { useMemo, type FC } from 'react';

import globalize from 'lib/globalize';
import { ErrorState, LoadingState } from 'ui';
import { isItemUnavailable } from 'utils/httpStatus';

import { useItemDetailsPrimary } from '../api/useItemDetails';
import { parseDetailsRouteParams } from '../utils/routeParams';
import ItemDetailsView from './ItemDetailsView';

interface ItemDetailsPageProps {
    searchParams: Pick<URLSearchParams, 'get'>;
}

/** The Item Details page: loading, an error, or the item. */
const ItemDetailsPage: FC<ItemDetailsPageProps> = ({ searchParams }) => {
    const params = useMemo(
        () => parseDetailsRouteParams(searchParams),
        [searchParams]
    );

    const primary = useItemDetailsPrimary(params);

    if (params.kind === null) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('MessageInvalidUrl')}
            />
        );
    }

    if (primary.isPending) {
        return (
            <LoadingState
                variant='block'
                label={globalize.translate('Loading')}
            />
        );
    }

    // Before the data: a read refused because the item was withdrawn keeps the old data, and the
    // page must not offer to play an item the server now refuses.
    if (primary.isError && isItemUnavailable(primary.error)) {
        return (
            <ErrorState
                title={globalize.translate('HeaderItemUnavailable')}
                message={globalize.translate('MessageItemUnavailable')}
            />
        );
    }

    if (primary.isError || !primary.data) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('MessageUnableToConnectToServer')}
                retryLabel={globalize.translate('Retry')}
                onRetry={() => void primary.refetch()}
            />
        );
    }

    return (
        <ItemDetailsView
            item={primary.data.item}
            user={primary.data.user}
            params={params}
        />
    );
};

export default ItemDetailsPage;
