import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import Page from 'components/Page';
import type { ItemDto } from 'types/base/models/item-dto';

import { useItemDetailsPrimary } from '../features/details/api/useItemDetails';
import ItemDetailsPage from '../features/details/components/ItemDetailsPage';
import { parseDetailsRouteParams } from '../features/details/utils/routeParams';
import { videoTitle } from '../features/videoPlayer/videoTitle';

/**
 * `/details` — the Item Details route.
 *
 * Async, registered through `ASYNC_USER_ROUTES` / `toAsyncPageRoute` in BOTH route families, so the
 * route resolves to this module under every supported application layout and there is no legacy
 * controller left to fall back to (#129 Step 1b, invariants 6 and 13).
 *
 * This module is deliberately thin: it exists to be the code-split boundary. Everything it needs
 * lives in `apps/modern/features/details`, which is why navigating here is what first requests the
 * route chunk and why none of it reaches the initial or startup delivery graph.
 */
const Details = () => {
    const [searchParams] = useSearchParams();
    // The question that the page below asks, so it is asked once.
    const { data } = useItemDetailsPrimary(
        useMemo(() => parseDetailsRouteParams(searchParams), [searchParams])
    );

    return (
        <Page
            id='itemDetailPage'
            title={data && videoTitle(data.item as ItemDto).whole}
            className='libraryPage itemDetailPage'
        >
            <ItemDetailsPage searchParams={searchParams} />
        </Page>
    );
};

export default Details;
