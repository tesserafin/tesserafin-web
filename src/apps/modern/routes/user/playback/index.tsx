import React, { type FC, type SubmitEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { MediaSegmentAction } from 'apps/legacy/features/playback/constants/mediaSegmentAction';
import {
    type Choice,
    ChoiceField,
    ToggleField
} from 'apps/modern/features/preferences/components/PlaybackFields';
import { PreferenceSection } from 'apps/modern/features/preferences/components/PreferenceSection';
import { usePlaybackSettings } from 'apps/modern/features/preferences/hooks/usePlaybackSettings';
import {
    type PlaybackSettingsValues,
    SEGMENT_TYPES
} from 'apps/modern/features/preferences/types/playbackSettingsValues';
import Page from 'components/Page';
import LoadingComponent from 'components/loading/LoadingComponent';
import {
    getAudioQualityOptions,
    getVideoQualityOptions
} from 'components/qualityOptions';
import toast from 'components/toast/toast';
import { MILLISECONDS_PER_MINUTE } from 'constants/time';
import { useApi } from 'hooks/useApi';
import { useCultures } from 'hooks/useCultures';
import { useExpertMode } from 'hooks/useExpertMode';
import globalize from 'lib/globalize';
import {
    StillWatchingConfiguration,
    StillWatchingOptions
} from 'plugins/stillWatching/constants';
import { ErrorState, Title } from 'ui';
import Button from 'ui/components/Button/Button';

type Change = (changes: Partial<PlaybackSettingsValues>) => void;

const automatic = (): Choice => ({
    value: '',
    label: globalize.translate('Auto')
});

/** Every bitrate of a list, plus the saved one when an older list offered it. */
const qualities = (
    options: ({ name: string; bitrate: number } | undefined)[],
    saved: string
): Choice[] => {
    const choices = options.flatMap((option) =>
        option ? [{ value: String(option.bitrate), label: option.name }] : []
    );
    if (saved && !choices.some(({ value }) => value === saved)) {
        choices.push({
            value: saved,
            label: `${(Number(saved) / 1_000_000).toFixed(1)} Mbps`
        });
    }
    return [automatic(), ...choices];
};

const skipLengths = (): Choice[] =>
    [5, 10, 15, 20, 25, 30].map((seconds) => ({
        value: String(seconds * 1000),
        label: globalize.translate('ValueSeconds', seconds)
    }));

const stillWatchingChoices = (): Choice[] =>
    Object.values(StillWatchingOptions).map((value) => {
        const { count, duration } = StillWatchingConfiguration[value];
        return {
            value,
            label:
                value === StillWatchingOptions.Disabled
                    ? globalize.translate('Disabled')
                    : globalize.translate(
                          'StillWatchingOption',
                          count,
                          Math.round(duration / MILLISECONDS_PER_MINUTE)
                      )
        };
    });

interface FieldsProps {
    values: PlaybackSettingsValues;
    change: Change;
    hasVideoQuality: boolean;
    hasMusicQuality: boolean;
}

/** What few people need: the page is complete without it. */
const ExpertFields: FC<FieldsProps> = ({
    values,
    change,
    hasVideoQuality,
    hasMusicQuality
}) => (
    <>
        <PreferenceSection title={globalize.translate('AudioAndSubtitles')}>
            <ChoiceField
                label={globalize.translate('LabelAllowedAudioChannels')}
                choices={[
                    automatic(),
                    {
                        value: '1',
                        label: globalize.translate('LabelSelectMono')
                    },
                    {
                        value: '2',
                        label: globalize.translate('LabelSelectStereo')
                    },
                    { value: '6', label: '5.1' },
                    { value: '8', label: '7.1' }
                ]}
                value={values.audioChannels}
                onChange={(audioChannels) => change({ audioChannels })}
            />
            <ChoiceField
                label={globalize.translate('LabelSelectAudioNormalization')}
                help={globalize.translate('SelectAudioNormalizationHelp')}
                choices={[
                    { value: 'Off', label: globalize.translate('Off') },
                    {
                        value: 'TrackGain',
                        label: globalize.translate('LabelTrackGain')
                    },
                    {
                        value: 'AlbumGain',
                        label: globalize.translate('LabelAlbumGain')
                    }
                ]}
                value={values.audioNormalization}
                onChange={(audioNormalization) =>
                    change({ audioNormalization })
                }
            />
            <ToggleField
                label={globalize.translate('RememberAudioSelections')}
                help={globalize.translate('RememberAudioSelectionsHelp')}
                value={values.rememberAudio}
                onChange={(rememberAudio) => change({ rememberAudio })}
            />
            <ToggleField
                label={globalize.translate('RememberSubtitleSelections')}
                help={globalize.translate('RememberSubtitleSelectionsHelp')}
                value={values.rememberSubtitles}
                onChange={(rememberSubtitles) => change({ rememberSubtitles })}
            />
        </PreferenceSection>

        {(hasVideoQuality || hasMusicQuality) && (
            <PreferenceSection title={globalize.translate('Quality')}>
                {hasVideoQuality && (
                    <ChoiceField
                        label={globalize.translate('LabelHomeNetworkQuality')}
                        choices={qualities(
                            getVideoQualityOptions({}),
                            values.videoQualityAtHome
                        )}
                        value={values.videoQualityAtHome}
                        onChange={(videoQualityAtHome) =>
                            change({ videoQualityAtHome })
                        }
                    />
                )}
                {hasMusicQuality && (
                    <ChoiceField
                        label={globalize.translate('MusicQualityAway')}
                        choices={qualities(
                            getAudioQualityOptions({}),
                            values.musicQualityAway
                        )}
                        value={values.musicQualityAway}
                        onChange={(musicQualityAway) =>
                            change({ musicQualityAway })
                        }
                    />
                )}
            </PreferenceSection>
        )}

        <PreferenceSection
            title={globalize.translate('HeaderMediaSegmentActions')}
        >
            {SEGMENT_TYPES.map((type) => (
                <ChoiceField
                    key={type}
                    label={globalize.translate(`MediaSegmentType.${type}`)}
                    choices={Object.values(MediaSegmentAction).map(
                        (action) => ({
                            value: action,
                            label: globalize.translate(
                                `MediaSegmentAction.${action}`
                            )
                        })
                    )}
                    value={values.segments[type]}
                    onChange={(action) =>
                        change({
                            segments: {
                                ...values.segments,
                                [type]: action as MediaSegmentAction
                            }
                        })
                    }
                />
            ))}
        </PreferenceSection>

        <PreferenceSection title={globalize.translate('Controls')}>
            <ChoiceField
                label={globalize.translate('LabelSkipBackLength')}
                choices={skipLengths()}
                value={values.skipBackLength}
                onChange={(skipBackLength) => change({ skipBackLength })}
            />
            <ChoiceField
                label={globalize.translate('LabelSkipForwardLength')}
                choices={skipLengths()}
                value={values.skipForwardLength}
                onChange={(skipForwardLength) => change({ skipForwardLength })}
            />
            <ChoiceField
                label={globalize.translate('StillWatchingPrompt')}
                choices={stillWatchingChoices()}
                value={values.stillWatching}
                onChange={(stillWatching) => change({ stillWatching })}
            />
            <ToggleField
                label={globalize.translate('EnableNextVideoInfoOverlay')}
                help={globalize.translate('EnableNextVideoInfoOverlayHelp')}
                value={values.nextVideoInfo}
                onChange={(nextVideoInfo) => change({ nextVideoInfo })}
            />
            <ToggleField
                label={globalize.translate('EnableCinemaMode')}
                help={globalize.translate('CinemaModeConfigurationHelp')}
                value={values.cinemaMode}
                onChange={(cinemaMode) => change({ cinemaMode })}
            />
        </PreferenceSection>
    </>
);

/** What a film or an episode does when it plays, for one user. */
const UserPlaybackPreferences: FC = () => {
    const [searchParams] = useSearchParams();
    const { user: self } = useApi();
    const { hasFailed, isSelf, policy, save, saved } = usePlaybackSettings(
        searchParams.get('userId') ?? self?.Id
    );
    const { data: cultures, isPending } = useCultures();
    const [isExpert] = useExpertMode();
    const [values, setValues] = useState<PlaybackSettingsValues>();

    useEffect(() => {
        if (saved) setValues(saved);
    }, [saved]);

    if (hasFailed) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
            />
        );
    }
    if (!saved || !values || isPending) return <LoadingComponent />;

    const change: Change = (changes) => setValues({ ...values, ...changes });
    const submit = async (event: SubmitEvent) => {
        event.preventDefault();
        try {
            await save(values);
            toast(globalize.translate('SettingsSaved'));
        } catch (error) {
            console.error('[UserPlaybackPreferences] not saved', error);
            toast(globalize.translate('ErrorDefault'));
        }
    };
    const hasVideoQuality =
        isSelf && Boolean(policy?.EnableVideoPlaybackTranscoding);

    return (
        <Page
            className='libraryPage userPreferencesPage noSecondaryNavPage'
            id='playbackPreferencesPage'
            title={globalize.translate('TitlePlayback')}
        >
            <div className='rf-preferences padded-left padded-right padded-bottom-page'>
                <Title kind='page' level={1}>
                    {globalize.translate('TitlePlayback')}
                </Title>
                <form onSubmit={(event) => void submit(event)}>
                    <PreferenceSection title={globalize.translate('Video')}>
                        <ChoiceField
                            label={globalize.translate(
                                'LabelAudioLanguagePreference'
                            )}
                            choices={[
                                {
                                    value: '',
                                    label: globalize.translate(
                                        'AudioLanguageOfTheFile'
                                    )
                                },
                                {
                                    value: 'OriginalLanguage',
                                    label: globalize.translate(
                                        'OriginalLanguage'
                                    )
                                },
                                ...(cultures ?? []).map((culture) => ({
                                    value:
                                        culture.ThreeLetterISOLanguageName ??
                                        '',
                                    label: culture.DisplayName ?? ''
                                }))
                            ]}
                            value={values.audioLanguage}
                            onChange={(audioLanguage) =>
                                change({ audioLanguage })
                            }
                        />
                        {hasVideoQuality && (
                            <ChoiceField
                                label={globalize.translate('VideoQualityAway')}
                                help={globalize.translate(
                                    'VideoQualityAwayHelp'
                                )}
                                choices={qualities(
                                    getVideoQualityOptions({}),
                                    values.videoQualityAway
                                )}
                                value={values.videoQualityAway}
                                onChange={(videoQualityAway) =>
                                    change({ videoQualityAway })
                                }
                            />
                        )}
                        <ToggleField
                            label={globalize.translate(
                                'PlayNextEpisodeAutomatically'
                            )}
                            value={values.nextEpisodeAutomatically}
                            onChange={(nextEpisodeAutomatically) =>
                                change({ nextEpisodeAutomatically })
                            }
                        />
                    </PreferenceSection>

                    {isExpert && (
                        <ExpertFields
                            values={values}
                            change={change}
                            hasVideoQuality={hasVideoQuality}
                            hasMusicQuality={
                                isSelf &&
                                Boolean(policy?.EnableAudioPlaybackTranscoding)
                            }
                        />
                    )}

                    <Button type='submit' size='large'>
                        {globalize.translate('Save')}
                    </Button>
                </form>
            </div>
        </Page>
    );
};

export default UserPlaybackPreferences;
