import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useDestinations } from 'apps/modern/components/navigation/useDestinations';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { BaseItemKind, getLibraryApi } from 'lib/tesserafin-sdk';

import type { StudioScreen } from './components/LivePreview';

/** Where the preview of the Studio can go at once: the person's own places, a title and a search. */
export function useScreens(): StudioScreen[] {
    const { api, user } = useApi();
    const sections = useDestinations();
    const { data: title } = useQuery({
        queryKey: ['Studio', user?.Id, 'title'],
        enabled: !!api && !!user?.Id,
        queryFn: async ({ signal }) => {
            const { data } = await getLibraryApi(api!).getItems(
                {
                    userId: user!.Id,
                    recursive: true,
                    includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Series],
                    limit: 1
                },
                { signal }
            );
            return data.Items?.[0] ?? null;
        }
    });

    return useMemo(
        () => [
            ...sections.flatMap(({ destinations }) =>
                destinations.flatMap(({ name, to }) =>
                    to ? [{ label: name, path: to }] : []
                )
            ),
            ...(title?.Id
                ? [
                      {
                          label: title.Name ?? '',
                          path: `/details?id=${title.Id}`
                      }
                  ]
                : []),
            { label: globalize.translate('Search'), path: '/search' },
            {
                label: globalize.translate('Settings'),
                path: '/mypreferencesmenu'
            }
        ],
        [sections, title]
    );
}
