import { isAxiosError } from 'axios';
import {
    AdoptionApplyOutcome,
    AdoptionFailureReason,
    AdoptionRecordCategory,
    AdoptionRecordStatus,
    AdoptionRollbackOutcome
} from 'lib/tesserafin-sdk';

/**
 * The server refuses with a problem document whose `detail` is a fixed code
 * (docs/adoption/jellyfin-import-contract.md). The wizard only translates it; it never decides.
 */
export const refusalCode = (error: unknown): string | undefined => {
    if (!isAxiosError(error)) return undefined;
    const detail: unknown = (
        error.response?.data as { detail?: unknown } | undefined
    )?.detail;
    return typeof detail === 'string' && /^[a-z0-9-]+$/.test(detail)
        ? detail
        : undefined;
};

const REFUSAL_KEYS: Record<string, string> = {
    'source-url-invalid': 'JellyfinImportRefusalSourceUrlInvalid',
    'source-url-https-required': 'JellyfinImportRefusalHttpsRequired',
    'source-key-invalid': 'JellyfinImportRefusalApiKeyInvalid',
    'import-busy': 'JellyfinImportRefusalBusy',
    'plan-changed': 'JellyfinImportRefusalPlanChanged',
    'session-not-planned': 'JellyfinImportRefusalNotPlanned',
    'session-not-applied': 'JellyfinImportRefusalNotApplied',
    'session-has-changes': 'JellyfinImportRefusalHasChanges',
    'new-account-missing': 'JellyfinImportRefusalNewAccountMissing',
    'new-account-unexpected': 'JellyfinImportRefusalNewAccountUnexpected',
    'new-account-password-weak': 'JellyfinImportRefusalPasswordWeak',
    'new-account-password-shared': 'JellyfinImportRefusalPasswordShared',
    'new-account-library-unknown': 'JellyfinImportRefusalLibraryUnknown',
    'session-not-captured': 'JellyfinImportRefusalNotCaptured',
    'mapping-user-unknown-or-repeated':
        'JellyfinImportRefusalMappingUserUnknown',
    'mapping-user-missing': 'JellyfinImportRefusalMappingUserMissing',
    'mapping-user-target-invalid': 'JellyfinImportRefusalMappingUserTarget',
    'mapping-user-duplicate-target':
        'JellyfinImportRefusalMappingUserDuplicate',
    'mapping-user-name-invalid': 'JellyfinImportRefusalMappingNameInvalid',
    'mapping-user-name-taken': 'JellyfinImportRefusalMappingNameTaken',
    'mapping-user-skip-invalid': 'JellyfinImportRefusalMappingSkip',
    'mapping-user-action-invalid': 'JellyfinImportRefusalMappingAction',
    'mapping-path-invalid': 'JellyfinImportRefusalMappingPathInvalid',
    'mapping-path-duplicate-source':
        'JellyfinImportRefusalMappingPathDuplicate',
    'mapping-path-limit': 'JellyfinImportRefusalMappingPathLimit'
};

/** The string key for a refusal; an unknown code falls back to a generic message. */
export const refusalKey = (code: string | undefined): string =>
    (code && REFUSAL_KEYS[code]) || 'JellyfinImportRefusalUnknown';

export const failureKey = (
    reason: AdoptionFailureReason | null | undefined
): string =>
    reason
        ? `JellyfinImportFailure${reason}`
        : 'JellyfinImportFailureInterrupted';

export const categoryKey = (category: AdoptionRecordCategory): string =>
    `JellyfinImportCategory${category}`;

export const statusKey = (status: AdoptionRecordStatus): string =>
    `JellyfinImportStatus${status}`;

export const ALL_FAILURES = Object.values(AdoptionFailureReason);
export const ALL_CATEGORIES = Object.values(AdoptionRecordCategory);
export const ALL_STATUSES = Object.values(AdoptionRecordStatus);

/** The report's columns, in the order the owner asked for: imported, ignored, conflict, unmatched; then the rollback. */
export const REPORT_COLUMNS = [
    'Imported',
    'Ignored',
    'Conflict',
    'Unmatched',
    'RolledBack',
    'ChangedSinceImport'
] as const;

export const applyOutcomeKey = (outcome: AdoptionApplyOutcome): string =>
    `JellyfinImportApplyOutcome${outcome}`;

export const rollbackOutcomeKey = (outcome: AdoptionRollbackOutcome): string =>
    `JellyfinImportRollbackOutcome${outcome}`;

export const ALL_APPLY_OUTCOMES = Object.values(AdoptionApplyOutcome);
export const ALL_ROLLBACK_OUTCOMES = Object.values(AdoptionRollbackOutcome);
