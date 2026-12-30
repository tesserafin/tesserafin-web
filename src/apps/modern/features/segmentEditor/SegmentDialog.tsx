import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { type FC, type SubmitEvent, useState } from 'react';

import globalize from 'lib/globalize';
import type { MediaSegmentApi } from 'lib/tesserafin-sdk/generated/api/media-segment-api';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import { MediaSegmentType } from 'lib/tesserafin-sdk/generated/models/media-segment-type';
import type { SegmentTimesDto } from 'lib/tesserafin-sdk/generated/models/segment-times-dto';
import Button from 'ui/components/Button/Button';

import { formatTime, parseTime } from './segmentTime';

/** What can be corrected. The server refuses the rest. */
export const EDITABLE_TYPES = [
    MediaSegmentType.Intro,
    MediaSegmentType.Outro
] as const;
type EditableType = (typeof EDITABLE_TYPES)[number];

export interface SegmentDialogProps {
    api: Pick<MediaSegmentApi, 'setSegmentTimes' | 'forgetSegmentTimes'>;
    itemId: string;
    segments: MediaSegmentDto[];
    onClose: (changed: boolean) => void;
}

interface SegmentFormProps {
    segment?: MediaSegmentDto;
    /** Sends the times, or forgets them. */
    send: (times: SegmentTimesDto | null) => void;
    isPending: boolean;
    error: Error | null;
}

const SegmentForm: FC<SegmentFormProps> = ({
    segment,
    send,
    isPending,
    error
}) => {
    const [start, setStart] = useState(formatTime(segment?.StartTicks ?? 0));
    const [end, setEnd] = useState(
        segment ? formatTime(segment.EndTicks ?? 0) : ''
    );
    const [isWrong, setIsWrong] = useState(false);

    const save = (event: SubmitEvent) => {
        event.preventDefault();
        const StartTicks = parseTime(start);
        const EndTicks = parseTime(end);
        if (
            StartTicks === null ||
            EndTicks === null ||
            EndTicks <= StartTicks
        ) {
            setIsWrong(true);
            return;
        }
        setIsWrong(false);
        send({ StartTicks, EndTicks });
    };

    const isOutside = isAxiosError(error) && error.response?.status === 400;
    const message =
        (isWrong && 'SegmentTimesError') ||
        (isOutside && 'SegmentTimesOutside') ||
        (error && 'ErrorDefault');

    return (
        <form onSubmit={save} onChange={() => setIsWrong(false)}>
            <DialogContent sx={{ pt: 0 }}>
                <DialogContentText>
                    {globalize.translate(
                        segment
                            ? `MediaSegmentOrigin.${segment.Origin}`
                            : 'SegmentUnknown'
                    )}
                </DialogContentText>
                <Stack direction='row' spacing={2} sx={{ mt: 2 }}>
                    <TextField
                        fullWidth
                        autoFocus
                        label={globalize.translate('SegmentStart')}
                        placeholder='0:45'
                        value={start}
                        error={isWrong}
                        onChange={(event) => setStart(event.target.value)}
                    />
                    <TextField
                        fullWidth
                        label={globalize.translate('SegmentEnd')}
                        placeholder='1:30'
                        value={end}
                        error={isWrong}
                        onChange={(event) => setEnd(event.target.value)}
                    />
                </Stack>
                {message && (
                    <DialogContentText role='alert' sx={{ mt: 2 }}>
                        {globalize.translate(message)}
                    </DialogContentText>
                )}
            </DialogContent>
            <DialogActions>
                <Button
                    type='button'
                    variant='text'
                    disabled={isPending}
                    onClick={() => send(null)}
                >
                    {globalize.translate('SegmentAutomatic')}
                </Button>
                <Button
                    type='button'
                    variant='text'
                    disabled={isPending}
                    onClick={() => send({ StartTicks: 0, EndTicks: 0 })}
                >
                    {globalize.translate('SegmentNone')}
                </Button>
                <Button type='submit' disabled={isPending}>
                    {globalize.translate('Save')}
                </Button>
            </DialogActions>
        </form>
    );
};

/** Where the intro and the credits of an episode are, when the file or the server is wrong. */
export const SegmentDialog: FC<SegmentDialogProps> = ({
    api,
    itemId,
    segments,
    onClose
}) => {
    const [type, setType] = useState<EditableType>(MediaSegmentType.Intro);
    const { mutate, reset, isPending, error } = useMutation({
        mutationFn: (segmentTimesDto: SegmentTimesDto | null) =>
            segmentTimesDto
                ? api.setSegmentTimes({ itemId, type, segmentTimesDto })
                : api.forgetSegmentTimes({ itemId, type }),
        onSuccess: () => onClose(true)
    });

    return (
        <Dialog open onClose={() => onClose(false)} maxWidth='xs' fullWidth>
            <DialogTitle>{globalize.translate('EditSegments')}</DialogTitle>
            <DialogContent sx={{ flex: 'none' }}>
                <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size='small'
                    color='primary'
                    value={type}
                    disabled={isPending}
                    onChange={(_event, value: EditableType | null) => {
                        // Pressing the chosen one again gives null.
                        if (!value) return;
                        reset();
                        setType(value);
                    }}
                >
                    {EDITABLE_TYPES.map((value) => (
                        <ToggleButton key={value} value={value}>
                            {globalize.translate(`MediaSegmentType.${value}`)}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </DialogContent>
            <SegmentForm
                key={type}
                segment={segments.find((segment) => segment.Type === type)}
                send={mutate}
                isPending={isPending}
                error={error}
            />
        </Dialog>
    );
};
