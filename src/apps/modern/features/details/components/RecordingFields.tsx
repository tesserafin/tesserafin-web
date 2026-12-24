import React, { useEffect, useRef, type FC } from 'react';

import type { DetailItem } from '../adapters/itemDetailsApi';

interface LegacyRecordingFields {
    destroy?: () => void;
    refresh?: () => void;
}

/**
 * The recording controls of a programme.
 *
 * `recordingfields` is still an imperative widget: it is made in an effect, in a node React owns,
 * and destroyed when the effect ends.
 */
const RecordingFields: FC<{ item: DetailItem }> = ({ item }) => {
    const host = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const parent = host.current;
        if (!parent) return;

        let instance: LegacyRecordingFields | null = null;
        let cancelled = false;

        void import('components/recordingcreator/recordingfields').then(
            ({ default: Fields }) => {
                if (cancelled || !host.current) return;
                instance = new Fields({
                    parent,
                    programId: item.Id,
                    serverId: item.ServerId
                }) as LegacyRecordingFields;
            }
        );

        return () => {
            cancelled = true;
            instance?.destroy?.();
            instance = null;
            if (parent) parent.innerHTML = '';
        };
    }, [item]);

    return <div ref={host} />;
};

export default RecordingFields;
