import { type ItemCounts } from 'lib/tesserafin-sdk';
import Grid from '@mui/material/Grid';
import type { IconName } from 'ui/components/Icon/Icon';
import React, { useMemo } from 'react';

import { useItemCounts } from 'apps/dashboard/features/metrics/api/useItemCounts';
import MetricCard, {
    type MetricCardProps
} from 'apps/dashboard/features/metrics/components/MetricCard';
import globalize from 'lib/globalize';
import Box from '@mui/material/Box';

interface MetricDefinition {
    key: keyof ItemCounts;
    i18n: string;
}

interface CardDefinition {
    icon: IconName;
    metrics: MetricDefinition[];
}

const CARD_DEFINITIONS: CardDefinition[] = [
    {
        icon: 'movie',
        metrics: [{ key: 'MovieCount', i18n: 'Movies' }]
    },
    {
        icon: 'tv',
        metrics: [
            { key: 'SeriesCount', i18n: 'Series' },
            { key: 'EpisodeCount', i18n: 'Episodes' }
        ]
    },
    {
        icon: 'music_note',
        metrics: [
            { key: 'AlbumCount', i18n: 'Albums' },
            { key: 'SongCount', i18n: 'Songs' }
        ]
    },
    {
        icon: 'music_video',
        metrics: [{ key: 'MusicVideoCount', i18n: 'MusicVideos' }]
    },
    {
        icon: 'book',
        metrics: [{ key: 'BookCount', i18n: 'Books' }]
    },
    {
        icon: 'video_library',
        metrics: [{ key: 'BoxSetCount', i18n: 'Collections' }]
    }
];

const ItemCountsWidget = () => {
    const { data: counts, isPending } = useItemCounts();

    const cards: MetricCardProps[] = useMemo(() => {
        return CARD_DEFINITIONS.filter(
            (def) =>
                // Include all cards while the request is pending
                isPending ||
                // Check if the metrics are present in counts
                def.metrics.some(({ key }) => counts?.[key])
        ).map(({ icon, metrics }) => ({
            icon,
            metrics: metrics.map(({ i18n, key }) => ({
                label: globalize.translate(i18n),
                value: counts?.[key]
            }))
        }));
    }, [counts, isPending]);

    return (
        <Box>
            <Grid
                container
                spacing={2}
                sx={{
                    alignItems: 'stretch'
                }}
            >
                {cards.map((card) => (
                    <Grid
                        key={card.metrics
                            .map((metric) => metric.label)
                            .join('-')}
                        size={{
                            xs: 12,
                            sm: 6,
                            lg: 4
                        }}
                    >
                        <MetricCard {...card} />
                    </Grid>
                ))}
            </Grid>
        </Box>
    );
};

export default ItemCountsWidget;
