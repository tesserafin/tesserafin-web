import { useCallback, useEffect, useState } from 'react';

import {
    getId,
    getMediaSegmentAction
} from 'apps/legacy/features/playback/utils/mediaSegmentSettings';
import { useApi } from 'hooks/useApi';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models/user-dto';
import appSettings from 'scripts/settings/appSettings';
import { currentSettings, UserSettings } from 'scripts/settings/userSettings';

import {
    type PlaybackSettingsValues,
    SEGMENT_TYPES
} from '../types/playbackSettingsValues';
import { saveUserConfiguration } from '../utils/saveUserConfiguration';

type Quality = [isAtHome: boolean, mediaType: 'Audio' | 'Video'];

const VIDEO_AT_HOME: Quality = [true, 'Video'];
const VIDEO_AWAY: Quality = [false, 'Video'];
const MUSIC_AWAY: Quality = [false, 'Audio'];

const readQuality = (quality: Quality) =>
    appSettings.enableAutomaticBitrateDetection(...quality)
        ? ''
        : String(appSettings.maxStreamingBitrate(...quality) ?? '');

const saveQuality = (quality: Quality, bitrate: string) => {
    appSettings.enableAutomaticBitrateDetection(...quality, !bitrate);
    if (bitrate) appSettings.maxStreamingBitrate(...quality, bitrate);
};

const read = (
    settings: UserSettings,
    { Configuration }: UserDto
): PlaybackSettingsValues => ({
    audioChannels: String(settings.allowedAudioChannels() ?? ''),
    audioLanguage: Configuration?.AudioLanguagePreference ?? '',
    audioNormalization: settings.selectAudioNormalization(),
    cinemaMode: settings.enableCinemaMode(),
    musicQualityAway: readQuality(MUSIC_AWAY),
    nextEpisodeAutomatically: Configuration?.EnableNextEpisodeAutoPlay ?? true,
    nextVideoInfo: settings.enableNextVideoInfoOverlay(),
    rememberAudio: Configuration?.RememberAudioSelections ?? true,
    rememberSubtitles: Configuration?.RememberSubtitleSelections ?? true,
    segments: Object.fromEntries(
        SEGMENT_TYPES.map((type) => [
            type,
            getMediaSegmentAction(settings, type)
        ])
    ) as PlaybackSettingsValues['segments'],
    skipBackLength: String(settings.skipBackLength()),
    skipForwardLength: String(settings.skipForwardLength()),
    stillWatching: settings.stillWatchingPrompt(),
    videoQualityAtHome: readQuality(VIDEO_AT_HOME),
    videoQualityAway: readQuality(VIDEO_AWAY)
});

/** The playback settings of a user, and how to save them. */
export function usePlaybackSettings(userId?: string) {
    const { client, user: self } = useApi();
    const selfId = self?.Id;
    const [loaded, setLoaded] = useState<{
        settings: UserSettings;
        user: UserDto;
        values: PlaybackSettingsValues;
    }>();
    const [hasFailed, setHasFailed] = useState(false);

    useEffect(() => {
        // Nothing of the user before may be seen or saved for this one.
        setLoaded(undefined);
        setHasFailed(false);
        if (!userId || !selfId || !client) return;

        let isCurrent = true;
        const load = async () => {
            const settings =
                userId === selfId ? currentSettings : new UserSettings();
            const user = await client.getUser(userId);
            await settings.setUserInfo(userId, client);
            if (isCurrent) {
                setLoaded({ settings, user, values: read(settings, user) });
            }
        };
        load().catch((error) => {
            console.error('[usePlaybackSettings] not loaded', error);
            if (isCurrent) setHasFailed(true);
        });

        return () => {
            isCurrent = false;
        };
        // The id, not the user: a save publishes the same user again.
    }, [client, selfId, userId]);

    /** The qualities belong to this browser: they are set by its own user only. */
    const isSelf = Boolean(userId) && userId === selfId;

    const save = useCallback(
        async (values: PlaybackSettingsValues) => {
            if (!userId || !loaded || !client) return;
            const { settings } = loaded;

            settings.allowedAudioChannels(Number(values.audioChannels) || null);
            settings.selectAudioNormalization(values.audioNormalization);
            settings.enableCinemaMode(values.cinemaMode);
            settings.enableNextVideoInfoOverlay(values.nextVideoInfo);
            settings.skipBackLength(Number(values.skipBackLength));
            settings.skipForwardLength(Number(values.skipForwardLength));
            settings.stillWatchingPrompt(values.stillWatching);
            SEGMENT_TYPES.forEach((type) => {
                settings.set(getId(type), values.segments[type], false);
            });
            if (isSelf) {
                saveQuality(VIDEO_AT_HOME, values.videoQualityAtHome);
                saveQuality(VIDEO_AWAY, values.videoQualityAway);
                saveQuality(MUSIC_AWAY, values.musicQualityAway);
            }

            await saveUserConfiguration(client, userId, {
                AudioLanguagePreference: values.audioLanguage,
                EnableNextEpisodeAutoPlay: values.nextEpisodeAutomatically,
                // A chosen language comes before the track that the file marks as its default.
                PlayDefaultAudioTrack: !values.audioLanguage,
                RememberAudioSelections: values.rememberAudio,
                RememberSubtitleSelections: values.rememberSubtitles
            });
        },
        [client, isSelf, loaded, userId]
    );

    return {
        hasFailed,
        isSelf,
        policy: loaded?.user.Policy,
        save,
        saved: loaded?.values
    };
}
