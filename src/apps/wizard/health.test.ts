import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { BackupFolderState } from 'lib/tesserafin-sdk/generated/models/backup-folder-state';
import { HardwareAccelerationType } from 'lib/tesserafin-sdk/generated/models/hardware-acceleration-type';
import { HardwareSelectionReason } from 'lib/tesserafin-sdk/generated/models/hardware-selection-reason';
import { LibraryFolderState } from 'lib/tesserafin-sdk/generated/models/library-folder-state';
import { ProviderKeyState } from 'lib/tesserafin-sdk/generated/models/provider-key-state';
import type { SetupReport } from 'lib/tesserafin-sdk/generated/models/setup-report';

import { healthLines } from './health';

const strings = JSON.parse(
    readFileSync(join(__dirname, '../../strings/en-us.json'), 'utf8')
) as Record<string, string>;

const report = (changes: SetupReport = {}): SetupReport => ({
    Folders: [
        {
            Library: 'Movies',
            Path: '/films',
            State: LibraryFolderState.Readable
        }
    ],
    Posters: ProviderKeyState.Accepted,
    VideoConversion: {
        Backend: HardwareAccelerationType.Vaapi,
        Reason: HardwareSelectionReason.AutoSelectedBackendVerified,
        Failed: []
    },
    Backups: { Path: '/backups', State: BackupFolderState.Ready },
    ...changes
});

describe('healthLines', () => {
    it('says that all is well', () => {
        const lines = healthLines(report());
        expect(lines.map(({ good }) => good)).toEqual([true, true, true, true]);
        expect(lines[2]).toMatchObject({
            text: 'HealthConversionChip',
            values: ['VA-API']
        });
    });

    it('names each folder that is not right, and where to change it', () => {
        const lines = healthLines(
            report({
                Folders: [
                    {
                        Library: 'Shows',
                        Path: '/series',
                        State: LibraryFolderState.Missing
                    }
                ]
            })
        );
        expect(lines[0]).toEqual({
            good: false,
            text: 'HealthFolderMissing',
            subject: 'Shows — /series',
            step: 'library'
        });
    });

    it('says that there is no library', () => {
        expect(healthLines(report({ Folders: [] }))[0]).toMatchObject({
            good: false,
            text: 'HealthNoLibrary'
        });
    });

    it('tells a chip that failed from a chip that is not there', () => {
        const conversion = (Reason: HardwareSelectionReason | null) =>
            healthLines(
                report({
                    VideoConversion: {
                        Backend: HardwareAccelerationType.None,
                        Reason,
                        Failed: [HardwareAccelerationType.Qsv]
                    }
                })
            )[2];
        expect(
            conversion(HardwareSelectionReason.AllProbesFailed)
        ).toMatchObject({ good: false, values: ['Intel Quick Sync'] });
        expect(
            conversion(HardwareSelectionReason.NoApplicableBackend)
        ).toMatchObject({ good: true, text: 'HealthConversionNoChip' });
        expect(conversion(null)).toMatchObject({
            good: false,
            text: 'HealthConversionNone'
        });
    });

    it('has a sentence for every state', () => {
        const reports = [
            ...Object.values(LibraryFolderState).map((State) =>
                report({ Folders: [{ State }] })
            ),
            ...Object.values(ProviderKeyState).map((Posters) =>
                report({ Posters })
            ),
            ...Object.values(BackupFolderState).map((State) =>
                report({ Backups: { State } })
            ),
            ...Object.values(HardwareSelectionReason).map((Reason) =>
                report({ VideoConversion: { Reason } })
            )
        ];
        for (const { text } of reports.flatMap(healthLines))
            expect(strings, text).toHaveProperty(text);
    });
});
