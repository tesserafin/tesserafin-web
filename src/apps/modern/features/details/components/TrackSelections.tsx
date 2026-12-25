import React, { type FC } from 'react';

import globalize from 'lib/globalize';
import { SelectField } from 'ui';

import type { TrackOption, TrackSelection } from '../hooks/useTrackSelection';
import type { DetailSelectorName } from '../constants/sections';

interface SelectorProps {
    name: DetailSelectorName;
    label: string;
    options: TrackOption[];
    value: string;
    disabled?: boolean;
    /** Defaults to "no options". */
    hidden?: boolean;
    onChange?: (value: string) => void;
}

/** One track selector. Without options it is hidden, from assistive technology too. */
const Selector: FC<SelectorProps> = ({
    name,
    label,
    options,
    value,
    disabled,
    hidden = options.length === 0,
    onChange
}) => (
    <SelectField
        className='rf-item-details__track'
        id={`itemDetails-${name}`}
        data-detail-select={name}
        label={label}
        options={options}
        value={value}
        hidden={hidden}
        disabled={disabled || options.length === 0}
        onChange={onChange}
    />
);

interface TrackSelectionsProps {
    tracks: TrackSelection;
}

/**
 * The version, video, audio and subtitle selectors.
 *
 * The video selector is disabled: the player takes no such choice.
 */
const TrackSelections: FC<TrackSelectionsProps> = ({ tracks }) => (
    <div className='rf-item-details__tracks'>
        <Selector
            name='selectSource'
            label={globalize.translate('LabelVersion')}
            options={tracks.sources}
            // A single version is no choice.
            hidden={tracks.sources.length <= 1}
            value={tracks.selectedSourceId}
            onChange={tracks.selectSource}
        />
        <Selector
            name='selectVideo'
            label={globalize.translate('Video')}
            options={tracks.videoTracks}
            value={tracks.selectedVideoIndex}
            disabled
        />
        <Selector
            name='selectAudio'
            label={globalize.translate('Audio')}
            options={tracks.audioTracks}
            value={tracks.selectedAudioIndex}
            disabled={tracks.audioTracks.length <= 1}
            onChange={tracks.selectAudio}
        />
        <Selector
            name='selectSubtitles'
            label={globalize.translate('Subtitles')}
            options={tracks.subtitleTracks}
            value={tracks.selectedSubtitleIndex}
            disabled={tracks.subtitleTracks.length <= 1}
            onChange={tracks.selectSubtitle}
        />
    </div>
);

export default TrackSelections;
