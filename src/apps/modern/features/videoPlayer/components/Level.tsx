import BrightnessLow from '@mui/icons-material/BrightnessLow';
import BrightnessMedium from '@mui/icons-material/BrightnessMedium';
import VolumeOff from '@mui/icons-material/VolumeOff';
import VolumeUp from '@mui/icons-material/VolumeUp';
import React, { type FC, useEffect, useState } from 'react';

import { PlayerEvent } from 'apps/legacy/features/playback/constants/playerEvent';
import { appHost } from 'components/apphost';
import { playbackManager } from 'components/playback/playbackmanager';
import { AppFeature } from 'constants/appFeature';
import globalize from 'lib/globalize';
import { Progress } from 'ui/components/Progress/Progress';
import Events from 'utils/events';

import type { Player } from '../videoPlayback';

const LASTS = 1500;

interface Shown {
    kind: 'volume' | 'brightness';
    value: number;
}

/** How loud or how bright it has become, when no slider is there to say it. */
export const Level: FC<{ player: Player }> = ({ player }) => {
    const [shown, setShown] = useState<Shown | null>(null);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const say = (next: Shown) => {
            clearTimeout(timer);
            timer = setTimeout(() => setShown(null), LASTS);
            setShown(next);
        };
        const volume = () => (player.isMuted() ? 0 : player.getVolume());
        // The engine also tells the volume it begins with.
        let last = volume();
        const onVolume = () => {
            const value = volume();
            // The device shows its own.
            const isTold =
                player.isLocalPlayer &&
                appHost.supports(AppFeature.PhysicalVolumeControl);
            if (value === last || isTold) return;
            last = value;
            say({ kind: 'volume', value });
        };
        const onBrightness = () =>
            say({
                kind: 'brightness',
                value: playbackManager.getBrightness(player) ?? 0
            });
        Events.on(player, PlayerEvent.VolumeChange, onVolume);
        Events.on(player, 'brightnesschange', onBrightness);
        return () => {
            clearTimeout(timer);
            Events.off(player, PlayerEvent.VolumeChange, onVolume);
            Events.off(player, 'brightnesschange', onBrightness);
        };
    }, [player]);

    if (!shown) return null;
    const { kind, value } = shown;
    const Icons =
        kind === 'volume'
            ? [VolumeOff, VolumeUp]
            : [BrightnessLow, BrightnessMedium];
    const Icon = Icons[value > 0 ? 1 : 0];
    return (
        <div className='rf-player-level' data-rf-slot='player-level'>
            <Icon />
            <Progress
                label={globalize.translate(
                    kind === 'volume' ? 'LabelVolumeLevel' : 'Brightness'
                )}
                value={value}
            />
        </div>
    );
};
