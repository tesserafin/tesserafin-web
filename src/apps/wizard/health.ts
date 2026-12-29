import type { SetupReport } from 'lib/tesserafin-sdk/generated/models/setup-report';

import type { WizardStepName } from './routes/steps';

/** One thing the server looked at: a sentence for the person, and where they can change it. */
export interface HealthLine {
    good: boolean;
    /** The key of a sentence, and what goes in it. */
    text: string;
    values?: string[];
    /** What it is about, when several lines say the same. */
    subject?: string;
    step?: WizardStepName;
}

/** What people call the interfaces of the graphics chips. */
const CHIPS: Record<string, string> = {
    amf: 'AMD AMF',
    qsv: 'Intel Quick Sync',
    nvenc: 'Nvidia NVENC',
    v4l2m2m: 'V4L2',
    vaapi: 'VA-API',
    videotoolbox: 'Apple VideoToolbox',
    rkmpp: 'Rockchip MPP'
};
const chip = (name = '') => CHIPS[name] ?? name;

const conversion = ({
    Backend,
    Reason,
    Failed = []
}: NonNullable<SetupReport['VideoConversion']>): HealthLine => {
    switch (Reason) {
        case 'PreferredBackendVerified':
        case 'AutoSelectedBackendVerified':
            return {
                good: true,
                text: 'HealthConversionChip',
                values: [chip(Backend)]
            };
        case 'NoApplicableBackend':
            return { good: true, text: 'HealthConversionNoChip' };
        case 'HardwareDisabled':
            return { good: true, text: 'HealthConversionOff' };
        case 'AllProbesFailed':
            return {
                good: false,
                text: 'HealthConversionFailed',
                values: [Failed.map(chip).join(', ')]
            };
        default:
            return { good: false, text: 'HealthConversionNone' };
    }
};

/** What the server says of itself, in the order one would mend it. */
export const healthLines = ({
    Folders = [],
    Posters = 'Missing',
    VideoConversion = {},
    Backups = {}
}: SetupReport): HealthLine[] => [
    ...(Folders.length
        ? Folders.map(
              ({ Library, Path, State }): HealthLine => ({
                  good: State === 'Readable',
                  text: `HealthFolder${State}`,
                  subject: `${Library} — ${Path}`,
                  step: 'library'
              })
          )
        : [{ good: false, text: 'HealthNoLibrary', step: 'library' } as const]),
    {
        good: Posters === 'Accepted',
        text: `HealthPosters${Posters}`,
        step: 'posters'
    },
    conversion(VideoConversion),
    {
        good: Backups.State === 'Ready',
        text: `HealthBackups${Backups.State}`,
        values: [Backups.Path ?? '']
    }
];
