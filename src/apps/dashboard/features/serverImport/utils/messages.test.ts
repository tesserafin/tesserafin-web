import { AxiosError, AxiosHeaders } from 'axios';
import { AdoptionSessionState, AdoptionUserAction } from 'lib/tesserafin-sdk';
import { describe, expect, it, vi } from 'vitest';

import strings from '../../../../../strings/en-us.json';
import { startingMapping } from './mapping';
import {
    ALL_CATEGORIES,
    ALL_FAILURES,
    ALL_APPLY_OUTCOMES,
    ALL_ROLLBACK_OUTCOMES,
    ALL_STATUSES,
    applyOutcomeKey,
    categoryKey,
    REPORT_COLUMNS,
    rollbackOutcomeKey,
    failureKey,
    refusalCode,
    refusalKey,
    statusKey
} from './messages';
import { PLEX_TEXTS } from './sources';

// Its start needs a page.
vi.mock('lib/globalize', () => ({ default: { translate: vi.fn() } }));

const english = strings as Record<string, string>;

const problem = (detail: unknown) =>
    new AxiosError('refused', '400', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { status: 400, detail }
    });

describe('Import messages', () => {
    it('has an English string for every server status, category, failure, state and action', () => {
        const keys = [
            ...ALL_STATUSES.map(statusKey),
            ...ALL_CATEGORIES.map(categoryKey),
            ...ALL_FAILURES.map(failureKey),
            ...Object.values(AdoptionSessionState).map(
                (s) => `ServerImportState${s}`
            ),
            ...Object.values(AdoptionUserAction).map(
                (a) => `ServerImportAction${a}`
            ),
            ...ALL_APPLY_OUTCOMES.map(applyOutcomeKey),
            ...ALL_ROLLBACK_OUTCOMES.map(rollbackOutcomeKey),
            ...ALL_ROLLBACK_OUTCOMES.map(
                (o) => `ServerImportAccountRollback${o}`
            ),
            ...REPORT_COLUMNS.map((c) => `ServerImportReport${c}`),
            ...Object.values(PLEX_TEXTS)
        ];
        expect(keys.filter((k) => !english[k])).toEqual([]);
    });

    it('names Jellyfin in no text that a Plex import shows', () => {
        const shown = Object.keys(english).filter(
            (key) =>
                key.includes('ServerImport') &&
                !['HeaderServerImport', 'ServerImportIntro'].includes(key) &&
                !PLEX_TEXTS[key]
        );
        expect(shown.length).toBeGreaterThan(80);
        expect(shown.filter((key) => /Jellyfin/.test(english[key]))).toEqual(
            []
        );
    });

    it('translates every refusal code the server documents', () => {
        const codes = [
            'source-url-invalid',
            'source-url-https-required',
            'source-key-invalid',
            'import-busy',
            'session-not-captured',
            'plan-changed',
            'session-not-planned',
            'session-not-applied',
            'session-has-changes',
            'new-account-missing',
            'new-account-unexpected',
            'new-account-password-weak',
            'new-account-password-shared',
            'new-account-library-unknown',
            'mapping-user-unknown-or-repeated',
            'mapping-user-missing',
            'mapping-user-target-invalid',
            'mapping-user-duplicate-target',
            'mapping-user-name-invalid',
            'mapping-user-name-taken',
            'mapping-user-skip-invalid',
            'mapping-user-action-invalid',
            'mapping-path-invalid',
            'mapping-path-duplicate-source',
            'mapping-path-limit'
        ];
        for (const code of codes) {
            const key = refusalKey(code);
            expect(key, code).not.toBe('ServerImportRefusalUnknown');
            expect(english[key], key).toBeTruthy();
        }
        expect(english[refusalKey('something-new')]).toBeTruthy();
    });

    it('reads the code from a problem document, and nothing else', () => {
        expect(refusalCode(problem('mapping-user-name-taken'))).toBe(
            'mapping-user-name-taken'
        );
        expect(
            refusalCode(problem('Some sentence with spaces'))
        ).toBeUndefined();
        expect(refusalCode(problem(undefined))).toBeUndefined();
        expect(refusalCode(new Error('x'))).toBeUndefined();
    });

    it('starts from the planned mapping, else the suggestion, as copies', () => {
        const suggested = {
            Users: [
                {
                    SourceUserId: 'a',
                    Action: AdoptionUserAction.Create,
                    NewAccountName: 'a'
                }
            ],
            Paths: [{ Source: '/s', Target: '/t' }]
        };
        const planned = {
            Users: [{ SourceUserId: 'a', Action: AdoptionUserAction.Skip }],
            Paths: []
        };
        const fromSuggestion = startingMapping({
            SourceUrl: 'http://x',
            SuggestedMapping: suggested
        });
        expect(fromSuggestion).toEqual(suggested);
        expect(fromSuggestion.Users?.[0]).not.toBe(suggested.Users[0]);
        expect(
            startingMapping({
                SourceUrl: 'http://x',
                SuggestedMapping: suggested,
                Mapping: planned
            })
        ).toEqual(planned);
    });
});
