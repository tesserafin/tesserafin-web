import React, { type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

import type {
    Destination,
    DestinationSection
} from 'components/navigation/destinations';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

const ROOT = '/dashboard';

/** `[address, name, picture]`, and the places it gathers when it has no address of its own. */
type Entry = [string, string, ReactNode?, Entry[]?];

const SECTIONS: { id: string; name: string; entries: Entry[] }[] = [
    {
        id: 'server',
        name: 'TabServer',
        entries: [
            ['', 'TabDashboard', <Icon name='dashboard' key='' />],
            ['/settings', 'General', <Icon name='settings' key='' />],
            ['/branding', 'HeaderBranding', <Icon name='palette' key='' />],
            ['/users', 'HeaderUsers', <Icon name='people' key='' />],
            [
                '',
                'HeaderLibraries',
                <Icon name='library_add' key='' />,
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
                <Icon name='play_circle' key='' />,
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
            ['/devices', 'HeaderDevices', <Icon name='devices' key='' />],
            ['/activity', 'HeaderActivity', <Icon name='analytics' key='' />]
        ]
    },
    {
        id: 'livetv',
        name: 'LiveTV',
        entries: [
            ['/livetv', 'LiveTV', <Icon name='live_tv' key='' />],
            ['/livetv/recordings', 'HeaderDVR', <Icon name='dvr' key='' />]
        ]
    },
    {
        id: 'advanced',
        name: 'TabAdvanced',
        entries: [
            ['/networking', 'TabNetworking', <Icon name='lan' key='' />],
            ['/keys', 'HeaderApiKeys', <Icon name='vpn_key' key='' />],
            ['/backups', 'HeaderBackups', <Icon name='backup' key='' />],
            [
                '/jellyfin-import',
                'HeaderJellyfinImport',
                <Icon name='move_down' key='' />
            ],
            ['/logs', 'TabLogs', <Icon name='article' key='' />],
            ['/tasks', 'TabScheduledTasks', <Icon name='schedule' key='' />]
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
