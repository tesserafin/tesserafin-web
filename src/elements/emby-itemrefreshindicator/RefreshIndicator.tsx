import React, { type FC, useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';

import 'elements/emby-progressring/emby-progressring.scss';
import { Progress } from 'ui/components/Progress/Progress';
import { toPercentString } from 'utils/number';
import { getCurrentDateTimeLocale } from 'lib/globalize';
import type { ItemDto } from 'types/base/models/item-dto';
import { useApi } from 'hooks/useApi';
import type { RefreshProgressMessage } from 'lib/tesserafin-sdk/generated/models/refresh-progress-message';
import {
    ServerMessageType,
    subscribeServerMessages
} from 'lib/tesserafin-sdk/serverMessages';

interface RefreshIndicatorProps {
    item: ItemDto;
    className?: string;
}

const RefreshIndicator: FC<RefreshIndicatorProps> = ({ item, className }) => {
    const { api } = useApi();

    const [showProgressBar, setShowProgressBar] = useState(
        !!item.RefreshProgress
    );
    const [progress, setProgress] = useState(item.RefreshProgress || 0);

    const onRefreshProgress = useCallback(
        ({ Data }: RefreshProgressMessage) => {
            if (Data?.ItemId === item?.Id) {
                const pct = Number.parseFloat(Data?.Progress ?? '0');

                if (pct && pct < 100) {
                    setShowProgressBar(true);
                } else {
                    setShowProgressBar(false);
                }

                setProgress(pct);
            }
        },
        [item?.Id, setShowProgressBar, setProgress]
    );

    useEffect(() => {
        return subscribeServerMessages(
            api,
            [ServerMessageType.RefreshProgress],
            onRefreshProgress
        );
    }, [api, onRefreshProgress]);

    return showProgressBar ? (
        <Progress
            kind='ring'
            className={classNames('progressring', className)}
            label={item.Name ?? ''}
            value={progress}
        >
            {toPercentString(
                Math.floor(progress) / 100,
                getCurrentDateTimeLocale()
            )}
        </Progress>
    ) : null;
};

export default RefreshIndicator;
