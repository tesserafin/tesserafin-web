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
 * (docs/adoption/import-contract.md). The wizard only translates it; it never decides.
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
    'source-url-invalid': 'ServerImportRefusalSourceUrlInvalid',
    'source-url-https-required': 'ServerImportRefusalHttpsRequired',
    'source-key-invalid': 'ServerImportRefusalKeyInvalid',
    'import-busy': 'ServerImportRefusalBusy',
    'plan-changed': 'ServerImportRefusalPlanChanged',
    'session-not-planned': 'ServerImportRefusalNotPlanned',
    'session-not-applied': 'ServerImportRefusalNotApplied',
    'session-has-changes': 'ServerImportRefusalHasChanges',
    'new-account-missing': 'ServerImportRefusalNewAccountMissing',
    'new-account-unexpected': 'ServerImportRefusalNewAccountUnexpected',
    'new-account-password-weak': 'ServerImportRefusalPasswordWeak',
    'new-account-password-shared': 'ServerImportRefusalPasswordShared',
    'new-account-library-unknown': 'ServerImportRefusalLibraryUnknown',
    'session-not-captured': 'ServerImportRefusalNotCaptured',
    'mapping-user-unknown-or-repeated': 'ServerImportRefusalMappingUserUnknown',
    'mapping-user-missing': 'ServerImportRefusalMappingUserMissing',
    'mapping-user-target-invalid': 'ServerImportRefusalMappingUserTarget',
    'mapping-user-duplicate-target': 'ServerImportRefusalMappingUserDuplicate',
    'mapping-user-name-invalid': 'ServerImportRefusalMappingNameInvalid',
    'mapping-user-name-taken': 'ServerImportRefusalMappingNameTaken',
    'mapping-user-skip-invalid': 'ServerImportRefusalMappingSkip',
    'mapping-user-action-invalid': 'ServerImportRefusalMappingAction',
    'mapping-path-invalid': 'ServerImportRefusalMappingPathInvalid',
    'mapping-path-duplicate-source': 'ServerImportRefusalMappingPathDuplicate',
    'mapping-path-limit': 'ServerImportRefusalMappingPathLimit'
};

/** The string key for a refusal; an unknown code falls back to a generic message. */
export const refusalKey = (code: string | undefined): string =>
    (code && REFUSAL_KEYS[code]) || 'ServerImportRefusalUnknown';

export const failureKey = (
    reason: AdoptionFailureReason | null | undefined
): string =>
    reason ? `ServerImportFailure${reason}` : 'ServerImportFailureInterrupted';

export const categoryKey = (category: AdoptionRecordCategory): string =>
    `ServerImportCategory${category}`;

export const statusKey = (status: AdoptionRecordStatus): string =>
    `ServerImportStatus${status}`;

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
    `ServerImportApplyOutcome${outcome}`;

export const rollbackOutcomeKey = (outcome: AdoptionRollbackOutcome): string =>
    `ServerImportRollbackOutcome${outcome}`;

export const ALL_APPLY_OUTCOMES = Object.values(AdoptionApplyOutcome);
export const ALL_ROLLBACK_OUTCOMES = Object.values(AdoptionRollbackOutcome);
