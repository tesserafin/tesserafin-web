import type {
    AccessSchedule,
    DynamicDayOfWeek,
    ParentalRating,
    UnratedItem,
    UserPolicy
} from 'lib/tesserafin-sdk';

const BITS_PER_MEGABIT = 1_000_000;

/** What can be hidden from a user while it has no rating, and the text that names it. */
export const UNRATED = [
    ['Movie', 'Movies'],
    ['Series', 'Shows'],
    ['Music', 'TabMusic'],
    ['Book', 'Books'],
    ['Trailer', 'Trailers'],
    ['LiveTvChannel', 'LiveTV']
] as const;

export const toMegabits = (bits?: number) => (bits ?? 0) / BITS_PER_MEGABIT;

/** The value of a rating in the list, which holds its score and what refines it. */
const ratingValue = (score: number, subScore?: number | null) =>
    subScore == null ? `${score}` : `${score}.${subScore}`;

/**
 * The ages to choose from, the ratings that mean the same one together. What the server holds is always among
 * them: it can come from the ratings of another country, and saving the page must not change it.
 */
export const listAges = (
    ratings: ParentalRating[],
    { MaxParentalRating: max, MaxParentalSubRating: subMax }: UserPolicy
) => {
    const names = new Map<string, string[]>();
    for (const { Name, RatingScore: rating } of ratings) {
        if (!Name || rating?.score == null) continue;
        const value = ratingValue(rating.score, rating.subScore);
        names.set(value, [...(names.get(value) ?? []), Name]);
    }
    const ages = [...names].map(([value, same]) => ({
        value,
        label: same.join(' / ')
    }));

    const current = max == null ? '' : ratingValue(max, subMax);
    if (current && !names.has(current)) {
        ages.unshift({ value: current, label: current });
    }
    return { ages, current };
};

const readLines = (form: FormData, name: string) => {
    const lines = form.get(name)?.toString().split('\n') ?? [];
    return [...new Set(lines.map((line) => line.trim()))].filter(Boolean);
};

const readSchedules = (form: FormData): AccessSchedule[] => {
    const starts = form.getAll('StartHour').map(Number);
    const ends = form.getAll('EndHour').map(Number);
    return form.getAll('DayOfWeek').map((day, index) => ({
        DayOfWeek: day as DynamicDayOfWeek,
        StartHour: starts[index],
        EndHour: ends[index]
    }));
};

export const hasImpossibleHours = ({ AccessSchedules }: UserPolicy) =>
    !!AccessSchedules?.some(
        ({ StartHour = 0, EndHour = 0 }) => StartHour >= EndHour
    );

/** The libraries that a user sees: none is listed for the one who sees them all. */
export const readLibraries = (form: FormData) => {
    const EnableAllFolders = form.has('EnableAllFolders');
    return {
        EnableAllFolders,
        EnabledFolders: EnableAllFolders
            ? []
            : form.getAll('EnabledFolders').map(String)
    };
};

/** What the form says, on top of what the page does not show. */
export const readPolicy = (form: FormData, policy: UserPolicy): UserPolicy => {
    const ids = (name: string) => form.getAll(name).map(String);
    const number = (name: string) => Number(form.get(name));
    const [age, subAge] = form.get('MaxAge')?.toString().split('.') ?? [];
    const EnableContentDeletion = form.has('EnableContentDeletion');
    const EnableAllDevices = form.has('EnableAllDevices');

    return {
        ...policy,
        ...readLibraries(form),
        IsAdministrator: form.has('IsAdministrator'),
        IsDisabled: form.has('IsDisabled'),
        IsHidden: form.has('IsHidden'),
        MaxParentalRating: age ? Number(age) : null,
        MaxParentalSubRating: subAge ? Number(subAge) : null,
        EnableContentDeletion,
        EnableContentDeletionFromFolders: EnableContentDeletion
            ? []
            : ids('EnableContentDeletionFromFolders'),
        EnableContentDownloading: form.has('EnableContentDownloading'),
        EnableRemoteAccess: form.has('EnableRemoteAccess'),
        EnableLiveTvAccess: form.has('EnableLiveTvAccess'),
        EnableLiveTvManagement: form.has('EnableLiveTvManagement'),
        EnableCollectionManagement: form.has('EnableCollectionManagement'),
        EnableContentPackManagement: form.has('EnableContentPackManagement'),
        EnableSubtitleManagement: form.has('EnableSubtitleManagement'),
        EnableRemoteControlOfOtherUsers: form.has(
            'EnableRemoteControlOfOtherUsers'
        ),
        EnableAllDevices,
        EnabledDevices: EnableAllDevices ? [] : ids('EnabledDevices'),
        LoginAttemptsBeforeLockout: number('LoginAttemptsBeforeLockout'),
        MaxActiveSessions: number('MaxActiveSessions'),
        RemoteClientBitrateLimit: Math.round(
            number('BitrateLimit') * BITS_PER_MEGABIT
        ),
        AllowedTags: readLines(form, 'AllowedTags'),
        BlockedTags: readLines(form, 'BlockedTags'),
        BlockUnratedItems: [
            ...(policy.BlockUnratedItems ?? []).filter(
                (item) => !UNRATED.some(([offered]) => offered === item)
            ),
            ...(ids('BlockUnratedItems') as UnratedItem[])
        ],
        AccessSchedules: readSchedules(form)
    };
};
