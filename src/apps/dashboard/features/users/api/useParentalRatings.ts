import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { getLocalizationApi } from 'lib/tesserafin-sdk';

/** The ratings of the country of the server, from the youngest age to the oldest. */
export const useParentalRatings = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: ['ParentalRatings'],
        queryFn: async ({ signal }) =>
            (await getLocalizationApi(api!).getParentalRatings({ signal }))
                .data,
        enabled: !!api
    });
};
