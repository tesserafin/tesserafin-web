import Analytics from '@mui/icons-material/Analytics';
import Article from '@mui/icons-material/Article';
import Backup from '@mui/icons-material/Backup';
import Dashboard from '@mui/icons-material/Dashboard';
import Devices from '@mui/icons-material/Devices';
import Dvr from '@mui/icons-material/Dvr';
import Lan from '@mui/icons-material/Lan';
import LibraryAdd from '@mui/icons-material/LibraryAdd';
import LiveTv from '@mui/icons-material/LiveTv';
import MoveDown from '@mui/icons-material/MoveDown';
import Palette from '@mui/icons-material/Palette';
import People from '@mui/icons-material/People';
import PlayCircle from '@mui/icons-material/PlayCircle';
import Schedule from '@mui/icons-material/Schedule';
import Settings from '@mui/icons-material/Settings';
import VpnKey from '@mui/icons-material/VpnKey';
import React, { type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

import type {
    Destination,
    DestinationSection
} from 'components/navigation/destinations';
import globalize from 'lib/globalize';

const ROOT = '/dashboard';

/** `[address, name, picture]`, and the places it gathers when it has no address of its own. */
type Entry = [string, string, ReactNode?, Entry[]?];

const SECTIONS: { id: string; name: string; entries: Entry[] }[] = [
    {
        id: 'server',
        name: 'TabServer',
        entries: [
            ['', 'TabDashboard', <Dashboard key='' />],
            ['/settings', 'General', <Settings key='' />],
            ['/branding', 'HeaderBranding', <Palette key='' />],
            ['/users', 'HeaderUsers', <People key='' />],
            [
                '',
                'HeaderLibraries',
                <LibraryAdd key='' />,
                [
                    ['/libraries', 'HeaderLibraries'],
                    ['/libraries/display', 'Display'],
                    ['/libraries/metadata', 'LabelMetadata'],
                    ['/libraries/providers', 'HeaderMetadataProviders'],
                    ['/libraries/nfo', 'TabNfoSettings']
                ]
            ],
            [
                '',
                'TitlePlayback',
                <PlayCircle key='' />,
                [
                    ['/playback/transcoding', 'Transcoding'],
                    ['/playback/resume', 'ButtonResume'],
                    ['/playback/streaming', 'TabStreaming'],
                    ['/playback/trickplay', 'Trickplay']
                ]
            ]
        ]
    },
    {
        id: 'devices',
        name: 'HeaderDevices',
        entries: [
            ['/devices', 'HeaderDevices', <Devices key='' />],
            ['/activity', 'HeaderActivity', <Analytics key='' />]
        ]
    },
    {
        id: 'livetv',
        name: 'LiveTV',
        entries: [
            ['/livetv', 'LiveTV', <LiveTv key='' />],
            ['/livetv/recordings', 'HeaderDVR', <Dvr key='' />]
        ]
    },
    {
        id: 'advanced',
        name: 'TabAdvanced',
        entries: [
            ['/networking', 'TabNetworking', <Lan key='' />],
            ['/keys', 'HeaderApiKeys', <VpnKey key='' />],
            ['/backups', 'HeaderBackups', <Backup key='' />],
            ['/jellyfin-import', 'HeaderJellyfinImport', <MoveDown key='' />],
            ['/logs', 'TabLogs', <Article key='' />],
            ['/tasks', 'TabScheduledTasks', <Schedule key='' />]
        ]
    }
];

const ADDRESSES = SECTIONS.flatMap(({ entries }) =>
    entries.flatMap(([address, , , within]) =>
        within ? within.map(([inner]) => inner) : [address]
    )
);

/** The address nearest to where one is: that of the users, on the page of one of them. */
export const nearestAddress = (pathname: string) => {
    const path = pathname.slice(ROOT.length);
    return ADDRESSES.filter(
        (address) =>
            path === address || (address && path.startsWith(`${address}/`))
    ).sort((a, b) => b.length - a.length)[0];
};

export function useDashboardDestinations(): DestinationSection[] {
    const here = nearestAddress(useLocation().pathname);

    const destination = ([
        address,
        name,
        icon,
        within
    ]: Entry): Destination => ({
        id: name,
        name: globalize.translate(name),
        icon,
        ...(within
            ? {
                  within: within.map((entry) => ({
                      ...destination(entry),
                      id: entry[0]
                  }))
              }
            : { to: ROOT + address, current: address === here })
    });

    return SECTIONS.map(({ id, name, entries }) => ({
        id,
        name: globalize.translate(name),
        destinations: entries.map(destination)
    }));
}
