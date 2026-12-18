import {
    type AdoptionRecordCategory,
    getAdoptionApi
} from 'lib/tesserafin-sdk';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { planKey, recordsKey } from './queryKeys';

export const useImportPlan = (sessionId: string | undefined) => {
    const { api } = useApi();

    return useQuery({
        queryKey: planKey(sessionId ?? ''),
        queryFn: async ({ signal }) =>
            (
                await getAdoptionApi(api!).getJellyfinImportPlan(
                    { sessionId: sessionId! },
                    { signal }
                )
            ).data,
        enabled: !!api && !!sessionId
    });
};

export interface PlanRecordsQuery {
    sourceUserId?: string;
    category?: AdoptionRecordCategory;
    startIndex: number;
    limit: number;
}

export const usePlanRecords = (
    sessionId: string | undefined,
    query: PlanRecordsQuery
) => {
    const { api } = useApi();

    return useQuery({
        queryKey: [...recordsKey(sessionId ?? ''), query],
        queryFn: async ({ signal }) =>
            (
                await getAdoptionApi(api!).getJellyfinImportPlanRecords(
                    { sessionId: sessionId!, ...query },
                    { signal }
                )
            ).data,
        enabled: !!api && !!sessionId,
        placeholderData: keepPreviousData
    });
};
