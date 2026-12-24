import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const lookup = vi.hoisted(() => ({
    getExternalIdInfos: vi.fn(),
    searchSeriesMatches: vi.fn(),
    previewSeriesIdentification: vi.fn(),
    applySearchCriteria: vi.fn()
}));
const item = vi.hoisted(() => ({
    Id: 'series-id',
    Type: 'Series',
    Name: 'Unmatched Smoke'
}));

vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({
    getLibraryApi: () => ({
        getItem: async () => ({ data: item })
    }),
    ItemLookupApi: class {
        constructor() {
            return lookup;
        }
    }
}));
vi.mock('../../lib/globalize', () => ({
    default: {
        translate: (key) => key,
        translateHtml: (value) => value.replace(/\$\{(\w+)\}/g, '$1')
    }
}));
vi.mock('../dialogHelper/dialogHelper', () => ({
    default: {
        createDialog: () => document.createElement('div'),
        open: (dialog) => document.body.append(dialog),
        close: (dialog) => {
            dialog.dispatchEvent(new Event('closing'));
            dialog.dispatchEvent(new Event('close'));
            dialog.remove();
        }
    }
}));
vi.mock('../focusManager', () => ({
    default: { focus: (element) => element.focus() }
}));
vi.mock('../layoutManager', () => ({ default: { tv: false } }));
vi.mock('../loading/loading', () => ({
    default: { show: vi.fn(), hide: vi.fn() }
}));
vi.mock('../toast/toast', () => ({ default: vi.fn() }));
vi.mock('../../elements/emby-input/emby-input', () => ({}));
vi.mock('../../elements/emby-checkbox/emby-checkbox', () => ({}));
vi.mock('../../elements/emby-button/paper-icon-button-light', () => ({}));

import { show } from './itemidentifier';

const lost = {
    Name: 'Lost',
    SearchProviderName: 'TVmaze',
    ProviderIds: { Imdb: 'tt0411008', TvMaze: '123' }
};

function submit(selector) {
    document
        .querySelector(selector)
        .dispatchEvent(new Event('submit', { cancelable: true }));
}

function enterTitle(value) {
    const input = document.querySelector('#txtLookupName');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('identify series', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        item.ProviderIds = { Tmdb: 'old-id' };
        lookup.getExternalIdInfos.mockResolvedValue({ data: [] });
        lookup.previewSeriesIdentification.mockResolvedValue({
            data: {
                Revision: '2026-12-11T12:15:00Z',
                CurrentName: 'Unmatched Smoke',
                CurrentProviderIds: { Tmdb: 'old-id' },
                Episodes: [
                    {
                        Name: 'Pilot file',
                        Season: 1,
                        Episode: 1,
                        ProposedName: 'Pilot'
                    },
                    { Name: 'Unnumbered file', Status: 'Ambiguous' }
                ]
            }
        });
    });

    afterEach(() => document.body.replaceChildren());

    it('searches a pasted link by exact ID, keeps the query on back, and applies a selected match', async () => {
        lookup.searchSeriesMatches.mockResolvedValue({
            data: {
                Results: [
                    { Name: 'Other Lost', ProviderIds: { Imdb: 'tt1234567' } },
                    lost
                ]
            }
        });
        lookup.applySearchCriteria.mockResolvedValue({});
        const closed = show('series-id', 'server-id');

        await vi.waitFor(() =>
            expect(document.querySelector('#txtLookupName')?.value).toBe(
                'Unmatched Smoke'
            )
        );
        enterTitle('https://www.imdb.com/title/tt0411008/');
        submit('.popupIdentifyForm');
        await vi.waitFor(() =>
            expect(
                document.querySelectorAll(
                    '.identificationSearchResultList button'
                )
            ).toHaveLength(1)
        );
        expect(lookup.searchSeriesMatches).toHaveBeenCalledWith(
            {
                seriesInfoRemoteSearchQuery: {
                    ItemId: 'series-id',
                    SearchInfo: { ProviderIds: { Imdb: 'tt0411008' } }
                }
            },
            { signal: expect.any(AbortSignal) }
        );
        document.querySelector('.btnEditSearch').click();
        expect(document.activeElement.value).toBe(
            'https://www.imdb.com/title/tt0411008/'
        );

        submit('.popupIdentifyForm');
        await vi.waitFor(() =>
            expect(
                document
                    .querySelector('.identificationSearchResults')
                    .classList.contains('hide')
            ).toBe(false)
        );
        document
            .querySelector('.identificationSearchResultList button')
            .click();
        expect(document.querySelector('.selectedSearchResult a').href).toBe(
            'https://www.tvmaze.com/shows/123'
        );
        expect(
            document.querySelector('#chkIdentifyReplaceImages').checked
        ).toBe(false);
        expect(
            document.querySelector('.identifyOptionsForm .btnSubmit').disabled
        ).toBe(true);
        await vi.waitFor(() =>
            expect(
                document.querySelector('.identifySeriesPreview').textContent
            ).toContain('Pilot file → Pilot')
        );
        expect(
            document.querySelector('.identifySeriesPreview').textContent
        ).toContain('IdentifyEpisodeAmbiguous');
        expect(
            document.querySelector('#chkIdentifyReplaceMetadata').checked
        ).toBe(false);
        submit('.identifyOptionsForm');

        await closed;
        expect(lookup.applySearchCriteria).toHaveBeenCalledWith({
            itemId: 'series-id',
            remoteSearchResult: lost,
            replaceAllImages: false,
            replaceExistingMetadata: false,
            expectedRevision: '2026-12-11T12:15:00Z'
        });
    });

    it('deduplicates an in-flight submission and ignores a response after the query changes', async () => {
        let firstResponse;
        lookup.searchSeriesMatches
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        firstResponse = resolve;
                    })
            )
            .mockResolvedValueOnce({
                data: {
                    Results: [
                        { ...lost, Name: 'Current match' },
                        { ...lost, Name: 'Another match' }
                    ]
                }
            });
        const closed = show('series-id', 'server-id').catch(() => undefined);

        await vi.waitFor(() =>
            expect(document.querySelector('#txtLookupName')).not.toBeNull()
        );
        enterTitle('first');
        submit('.popupIdentifyForm');
        submit('.popupIdentifyForm');
        expect(lookup.searchSeriesMatches).toHaveBeenCalledTimes(1);
        const [, firstOptions] = lookup.searchSeriesMatches.mock.calls[0];

        enterTitle('second');
        expect(firstOptions.signal.aborted).toBe(true);
        submit('.popupIdentifyForm');
        await vi.waitFor(() =>
            expect(
                document.querySelectorAll(
                    '.identificationSearchResultList button'
                )
            ).toHaveLength(2)
        );
        firstResponse({ data: { Results: [lost] } });
        await Promise.resolve();
        expect(
            document.querySelector('.identificationSearchResultList')
                .textContent
        ).toContain('Current match');
        expect(
            document.querySelectorAll('.identificationSearchResultList button')
        ).toHaveLength(2);
        document.querySelector('.btnCancel').click();
        document.querySelector('.btnCancel').click();
        await closed;
    });

    it('offers to replace the metadata of a series that never matched', async () => {
        item.ProviderIds = {};
        lookup.searchSeriesMatches.mockResolvedValue({
            data: { Results: [lost] }
        });
        void show('series-id', 'server-id').catch(() => undefined);
        await vi.waitFor(() =>
            expect(document.querySelector('#txtLookupName')).not.toBeNull()
        );
        enterTitle('Lost');
        submit('.popupIdentifyForm');
        await vi.waitFor(() =>
            expect(
                document.querySelector('.identificationSearchResultList button')
            ).not.toBeNull()
        );
        document
            .querySelector('.identificationSearchResultList button')
            .click();

        expect(
            document.querySelector('#chkIdentifyReplaceMetadata').checked
        ).toBe(true);
        expect(
            document.querySelector('#chkIdentifyReplaceImages').checked
        ).toBe(false);
    });

    describe('when a provider has no match to give', () => {
        const sources = (selector) =>
            [
                ...document.querySelectorAll(`${selector} .identifySources li`)
            ].map((row) => row.textContent);

        async function search(data) {
            lookup.searchSeriesMatches.mockResolvedValue({ data });
            void show('series-id', 'server-id').catch(() => undefined);
            await vi.waitFor(() =>
                expect(document.querySelector('#txtLookupName')).not.toBeNull()
            );
            enterTitle('Lost');
            submit('.popupIdentifyForm');
            await vi.waitFor(() =>
                expect(
                    document.querySelector('.popupIdentifyForm button').disabled
                ).toBe(false)
            );
        }

        it('says that none could be searched, and why', async () => {
            await search({
                Results: [],
                Sources: [
                    { Name: 'TMDb', State: 'NotConfigured' },
                    { Name: 'OMDb', State: 'KeyRejected' },
                    { Name: 'TVmaze', State: 'Disabled' }
                ]
            });

            expect(document.querySelector('.identifyStatus').textContent).toBe(
                'IdentifyNoProviderAnswered'
            );
            expect(sources('.popupIdentifyForm')).toEqual([
                'IdentifyProviderNotConfigured',
                'IdentifyProviderKeyRejected',
                'IdentifyProviderDisabled',
                'IdentifyConfigureProviders'
            ]);

            enterTitle('Lost again');
            expect(sources('.popupIdentifyForm')).toEqual([]);
        });

        it('says that nothing matched once a provider answered', async () => {
            await search({
                Results: [],
                Sources: [{ Name: 'TVmaze', State: 'Answered' }]
            });

            expect(document.querySelector('.identifyStatus').textContent).toBe(
                'IdentifyNoMatches'
            );
            expect(sources('.popupIdentifyForm')).toEqual([]);
        });

        it('keeps the matches of the others and names the one that failed', async () => {
            await search({
                Results: [lost],
                Sources: [
                    { Name: 'TVmaze', State: 'Answered' },
                    { Name: 'TMDb', State: 'RateLimited' },
                    { Name: 'OMDb', State: 'Disabled' }
                ]
            });

            expect(
                document.querySelectorAll(
                    '.identificationSearchResultList button'
                )
            ).toHaveLength(1);
            expect(sources('.identificationSearchResults')).toEqual([
                'IdentifyProviderRateLimited'
            ]);
        });
    });
});
