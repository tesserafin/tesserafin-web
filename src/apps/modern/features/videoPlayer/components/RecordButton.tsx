import FiberManualRecord from '@mui/icons-material/FiberManualRecord';
import FiberSmartRecord from '@mui/icons-material/FiberSmartRecord';
import { useQueryClient } from '@tanstack/react-query';
import React, { type FC, type Ref } from 'react';

import recordingHelper from 'components/recordingcreator/recordinghelper';
import { useApi } from 'hooks/useApi';
import { getItemQuery, useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';

import { Control } from './Control';

/** Records the programme on the air, then its series, then neither. */
export const RecordButton: FC<{
    programId: string;
    ref: Ref<HTMLButtonElement>;
}> = ({ programId, ref }) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const { data: program } = useItem(programId);
    if (!program || !user?.Policy?.EnableLiveTvManagement) return null;

    const { ServerId, Id, TimerId, SeriesTimerId, Status } = program;
    const isRecorded =
        Boolean(TimerId) && (Status ?? 'Cancelled') !== 'Cancelled';

    const toggle = async () => {
        try {
            await recordingHelper.toggleRecording(
                ServerId,
                Id,
                TimerId,
                Status,
                SeriesTimerId
            );
        } catch {
            // Asked, and answered no.
        }
        await queryClient.invalidateQueries({
            queryKey: getItemQuery(api, programId, user.Id).queryKey
        });
    };

    return (
        <Control
            ref={ref}
            label={globalize.translate('Record')}
            className='rf-player__record'
            aria-pressed={isRecorded}
            onClick={() => void toggle()}
        >
            {isRecorded && SeriesTimerId ? (
                <FiberSmartRecord />
            ) : (
                <FiberManualRecord />
            )}
        </Control>
    );
};
