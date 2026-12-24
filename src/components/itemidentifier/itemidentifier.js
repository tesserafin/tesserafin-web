import escapeHtml from 'escape-html';
import { ServerConnections } from 'lib/serverConnections';
import { getLibraryApi, ItemLookupApi } from 'lib/tesserafin-sdk';
import { getHttpStatus } from 'utils/httpStatus';
import globalize from '../../lib/globalize';
import browser from '../../scripts/browser';
import scrollHelper from '../../scripts/scrollHelper';
import dialogHelper from '../dialogHelper/dialogHelper';
import focusManager from '../focusManager';
import layoutManager from '../layoutManager';
import loading from '../loading/loading';
import toast from '../toast/toast';
import '../../elements/emby-input/emby-input';
import '../../elements/emby-checkbox/emby-checkbox';
import '../../elements/emby-button/paper-icon-button-light';
import '../formdialog.scss';
import 'material-design-icons-iconfont';
import '../cardbuilder/card.scss';
import template from './itemidentifier.template.html';
import { parseSeriesSearch, seriesCatalogLink } from './seriesSearch';

const remoteSearch = {
    Book: (api, query, options) =>
        api.getBookRemoteSearchResults(
            { bookInfoRemoteSearchQuery: query },
            options
        ),
    BoxSet: (api, query, options) =>
        api.getBoxSetRemoteSearchResults(
            { boxSetInfoRemoteSearchQuery: query },
            options
        ),
    Movie: (api, query, options) =>
        api.getMovieRemoteSearchResults(
            { movieInfoRemoteSearchQuery: query },
            options
        ),
    MusicAlbum: (api, query, options) =>
        api.getMusicAlbumRemoteSearchResults(
            { albumInfoRemoteSearchQuery: query },
            options
        ),
    MusicArtist: (api, query, options) =>
        api.getMusicArtistRemoteSearchResults(
            { artistInfoRemoteSearchQuery: query },
            options
        ),
    MusicVideo: (api, query, options) =>
        api.getMusicVideoRemoteSearchResults(
            { musicVideoInfoRemoteSearchQuery: query },
            options
        ),
    Person: (api, query, options) =>
        api.getPersonRemoteSearchResults(
            { personLookupInfoRemoteSearchQuery: query },
            options
        ),
    Series: async (api, query, options) => {
        const { data } = await api.searchSeriesMatches(
            { seriesInfoRemoteSearchQuery: query },
            options
        );
        return { data: data.Results ?? [], sources: data.Sources ?? [] };
    },
    Trailer: (api, query, options) =>
        api.getTrailerRemoteSearchResults(
            { trailerInfoRemoteSearchQuery: query },
            options
        )
};

function imageUrl(value) {
    if (typeof value !== 'string') {
        return;
    }
    try {
        const url = new URL(value, window.location.origin);
        if (['https:', 'http:'].includes(url.protocol)) {
            return url.href;
        }
    } catch {
        // The result card can render without artwork.
    }
}

function resultButton(result, type) {
    const shape =
        type === 'MusicAlbum' || type === 'MusicArtist' ? 'square' : 'portrait';
    const button = document.createElement('button');
    button.type = 'button';
    button.classList.add(
        'card',
        'scalableCard',
        shape + 'Card',
        shape + 'Card-scalable'
    );
    if (layoutManager.tv) {
        button.classList.add('show-focus');
        if (!browser.slow && !browser.edge) {
            button.classList.add('show-animation');
        }
    }

    const url = imageUrl(result.ImageUrl);
    const lines = [
        result.Name,
        result.SearchProviderName,
        result.AlbumArtist?.Name,
        result.ProductionYear
    ].filter(Boolean);
    const labels = lines.map((line, index) => {
        const position = index === 0 ? 'first' : 'secondary';
        return (
            '<div class="cardText cardText-' +
            position +
            ' cardTextCentered">' +
            escapeHtml(line) +
            '</div>'
        );
    });
    button.innerHTML =
        '<div class="cardBox cardBox-bottompadded"><div class="cardScalable">' +
        '<div class="cardPadder-' +
        shape +
        '"></div><div class="cardContent searchImage">' +
        '<div class="cardImageContainer coveredImage" aria-hidden="true"></div></div></div>' +
        labels.join('') +
        '</div>';
    const artwork = button.querySelector('.cardImageContainer');
    if (url) {
        artwork.style.backgroundImage = 'url(' + JSON.stringify(url) + ')';
    } else {
        artwork.classList.add(
            'defaultCardBackground',
            'defaultCardBackground1'
        );
        const label = document.createElement('div');
        label.className = 'cardText cardCenteredText';
        label.textContent = result.Name;
        artwork.append(label);
    }
    return button;
}

function showSelection(panel, result, series) {
    const name = document.createElement('h4');
    name.textContent = [result.Name, result.ProductionYear]
        .filter(Boolean)
        .join(' · ');
    panel.replaceChildren(name);

    const url = imageUrl(result.ImageUrl);
    if (url) {
        const image = document.createElement('img');
        image.src = url;
        image.alt = '';
        image.style.maxHeight = '240px';
        image.style.maxWidth = '100%';
        panel.append(image);
    }
    if (result.SearchProviderName) {
        const source = document.createElement('p');
        const link =
            series &&
            seriesCatalogLink(result.SearchProviderName, result.ProviderIds);
        if (link) {
            const anchor = document.createElement('a');
            anchor.className = 'button-link';
            anchor.href = link;
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
            anchor.textContent = result.SearchProviderName;
            source.append(anchor);
        } else {
            source.textContent = result.SearchProviderName;
        }
        panel.append(source);
    }
}

function renderSeriesPreview(panel, preview) {
    const current = document.createElement('p');
    current.textContent = globalize.translate(
        'IdentifyCurrentSeries',
        preview.CurrentName
    );
    const identifiers = document.createElement('p');
    identifiers.textContent = Object.entries(preview.CurrentProviderIds ?? {})
        .map(([source, id]) => `${source} ${id}`)
        .join(' · ');
    panel.replaceChildren(current);
    if (identifiers.textContent) panel.append(identifiers);

    const heading = document.createElement('h4');
    heading.textContent = globalize.translate('IdentifyEpisodeMappingSample');
    panel.append(heading);
    const episodes = preview.Episodes ?? [];
    if (!episodes.length) {
        const empty = document.createElement('p');
        empty.textContent = globalize.translate('IdentifyNoLocalEpisodes');
        panel.append(empty);
        return;
    }

    const list = document.createElement('ul');
    for (const episode of episodes) {
        const row = document.createElement('li');
        const status =
            episode.Status === 'Ambiguous'
                ? 'IdentifyEpisodeAmbiguous'
                : 'IdentifyEpisodeUnresolved';
        const destination = episode.ProposedName ?? globalize.translate(status);
        const number =
            episode.Season != null && episode.Episode != null
                ? `S${episode.Season}E${episode.Episode} · `
                : '';
        row.textContent = `${number}${episode.Name} → ${destination}`;
        list.append(row);
    }
    panel.append(list);
}

const SOURCE_PROBLEMS = {
    Disabled: 'IdentifyProviderDisabled',
    NotConfigured: 'IdentifyProviderNotConfigured',
    KeyRejected: 'IdentifyProviderKeyRejected',
    RateLimited: 'IdentifyProviderRateLimited',
    Failed: 'IdentifyProviderFailed'
};

function showSourceProblems(list, sources) {
    const problems = sources.filter(({ State }) => SOURCE_PROBLEMS[State]);
    list.replaceChildren(
        ...problems.map(({ Name, State }) => {
            const row = document.createElement('li');
            row.textContent = globalize.translate(SOURCE_PROBLEMS[State], Name);
            return row;
        })
    );
    if (
        problems.some(({ State }) =>
            ['NotConfigured', 'KeyRejected'].includes(State)
        )
    ) {
        const link = document.createElement('a');
        link.className = 'button-link';
        link.href = '#/dashboard/libraries/providers';
        // The search stays open here, to run again once the key is stored.
        link.target = '_blank';
        link.textContent = globalize.translate('IdentifyConfigureProviders');
        const row = document.createElement('li');
        row.append(link);
        list.append(row);
    }
    list.hidden = !problems.length;
}

function addExternalIds(container, idList) {
    for (const { Key, Name, Type } of idList) {
        if (!Key || !Name) continue;

        const field = document.createElement('div');
        field.className = 'inputContainer';
        const label = Type ? Name + ' ' + globalize.translate(Type) : Name;
        const input = document.createElement('input', { is: 'emby-input' });
        input.className = 'txtLookupId';
        input.dataset.providerkey = Key;
        input.id = 'txtLookup' + Key;
        input.setAttribute(
            'label',
            globalize.translate('LabelDynamicExternalId', label)
        );
        field.append(input);
        container.append(field);
    }
}

function initializeDialog(dialog, item, lookup, library) {
    const series = item.Type === 'Series';
    const form = dialog.querySelector('.popupIdentifyForm');
    const title = dialog.querySelector('#txtLookupName');
    const year = dialog.querySelector('#txtLookupYear');
    const searchButton = form.querySelector('button[type=submit]');
    const status = form.querySelector('.identifyStatus');
    const searchSources = form.querySelector('.identifySources');
    const resultsPanel = dialog.querySelector('.identificationSearchResults');
    const resultList = resultsPanel.querySelector(
        '.identificationSearchResultList'
    );
    const resultSources = resultsPanel.querySelector('.identifySources');
    const confirm = dialog.querySelector('.identifyOptionsForm');
    const applyButton = confirm.querySelector('.btnSubmit');
    const applyStatus = confirm.querySelector('.identifyApplyStatus');
    const imageCheckbox = confirm.querySelector('#chkIdentifyReplaceImages');
    const replaceMetadata = confirm.querySelector(
        '#chkIdentifyReplaceMetadata'
    );
    const previewPanel = confirm.querySelector('.identifySeriesPreview');
    const retryPreview = confirm.querySelector('.identifyRetryPreview');

    let currentPanel = form;
    let searchRequest;
    let selected;
    let previewRequest;
    let previewRevision;
    let lastResultButton;
    let application;
    let changed = false;
    let closed = false;
    let providerSelect;

    function cancelPreview() {
        previewRequest?.abort();
        previewRequest = undefined;
        previewRevision = undefined;
    }

    async function requestPreview() {
        cancelPreview();
        const controller = new AbortController();
        previewRequest = controller;
        previewPanel.replaceChildren();
        retryPreview.classList.add('hide');
        applyButton.disabled = true;
        setStatus(applyStatus, 'IdentifyPreviewLoading');
        try {
            const { data } = await lookup.previewSeriesIdentification(
                { itemId: item.Id, remoteSearchResult: selected },
                { signal: controller.signal }
            );
            if (previewRequest !== controller || closed) return;
            previewRevision = data.Revision;
            renderSeriesPreview(previewPanel, data);
            setStatus(applyStatus);
            applyButton.disabled = !previewRevision;
        } catch {
            if (previewRequest !== controller || closed) return;
            setStatus(applyStatus, 'IdentifyPreviewFailed');
            retryPreview.classList.remove('hide');
        }
    }

    retryPreview.addEventListener('click', () => void requestPreview());
    replaceMetadata.closest('label').classList.toggle('hide', !series);

    if (item.Path) {
        dialog.querySelector('.fldPath').classList.remove('hide');
        dialog.querySelector('.txtPath').textContent = item.Path;
    }
    if (item.Type === 'Person' || item.Type === 'BoxSet') {
        year.closest('.fldLookupYear').classList.add('hide');
    }

    const options = form.querySelector('.identifyOptions');
    if (series) {
        title.value = item.Name || '';
        title.setAttribute(
            'label',
            globalize.translate('IdentifySeriesTitleOrLink')
        );
        form.querySelector('.identifyHelp').classList.add('hide');
        const more = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = globalize.translate('IdentifyMoreOptions');
        options.before(more);
        more.append(summary, options);
        more.addEventListener('toggle', async () => {
            if (!more.open || providerSelect) return;
            try {
                const { data } = await library.getLibraryOptionsInfo({
                    libraryContentType: 'tvshows'
                });
                const fetchers = data.TypeOptions?.find(
                    (entry) => entry.Type === 'Series'
                )?.MetadataFetchers;
                if (
                    closed ||
                    providerSelect ||
                    !fetchers?.some((fetcher) => fetcher.Name)
                )
                    return;

                const label = document.createElement('label');
                label.className = 'selectContainer';
                label.textContent = globalize.translate('IdentifyProvider');
                providerSelect = document.createElement('select');
                providerSelect.append(
                    new Option(globalize.translate('IdentifyAllProviders'), '')
                );
                for (const { Name } of fetchers) {
                    if (Name) providerSelect.append(new Option(Name, Name));
                }
                label.append(providerSelect);
                options.prepend(label);
            } catch {
                // Title and explicit ID searches still work.
            }
        });
    }
    lookup
        .getExternalIdInfos({ itemId: item.Id })
        .then(({ data }) => {
            if (!closed)
                addExternalIds(
                    options.querySelector('.identifyProviderIds'),
                    data
                );
        })
        .catch(() => {
            // The existing title search and recognized catalog links still work.
        });

    function showPanel(panel, focusTarget) {
        currentPanel.classList.add('hide');
        panel.classList.remove('hide');
        currentPanel = panel;
        panel
            .closest('.dialogContentInner')
            .classList.toggle(
                'dialog-content-centered',
                panel !== resultsPanel
            );
        if (focusTarget) focusManager.focus(focusTarget);
    }

    function setStatus(element, key, ...args) {
        element.textContent = key ? globalize.translate(key, ...args) : '';
        element.hidden = !key;
    }

    function cancelSearch() {
        searchRequest?.abort();
        searchRequest = undefined;
        searchButton.disabled = false;
        setStatus(status);
        showSourceProblems(searchSources, []);
    }

    form.addEventListener('input', cancelSearch);
    form.addEventListener('change', cancelSearch);
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (searchRequest) return;

        const input = title.value.trim();
        const ids = Object.fromEntries(
            Array.from(form.querySelectorAll('.txtLookupId'))
                .filter((field) => field.value.trim())
                .map((field) => [field.dataset.providerkey, field.value.trim()])
        );
        const parsed = series && parseSeriesSearch(input);
        if (parsed?.error) {
            setStatus(status, parsed.error);
            return;
        }

        const explicitIds = parsed?.catalog
            ? { [parsed.catalog]: parsed.id }
            : ids;
        const hasIds = Object.keys(explicitIds).length > 0;
        if (!hasIds && !input) {
            setStatus(status, 'PleaseEnterNameOrId');
            return;
        }
        const query = {
            ItemId: item.Id,
            SearchInfo: { ProviderIds: explicitIds }
        };
        if (!series || !hasIds) {
            if (input) query.SearchInfo.Name = input;
            if (year.value) query.SearchInfo.Year = Number(year.value);
        }
        if (providerSelect?.value)
            query.SearchProviderName = providerSelect.value;

        const request = new AbortController();
        searchRequest = request;
        searchButton.disabled = true;
        setStatus(status, 'IdentifySearching');
        showSourceProblems(searchSources, []);

        try {
            const { data, sources = [] } = await remoteSearch[item.Type](
                lookup,
                query,
                { signal: request.signal }
            );
            if (searchRequest !== request) return;

            const results = parsed?.catalog
                ? data.filter((result) =>
                      Object.entries(result.ProviderIds ?? {}).some(
                          ([key, id]) =>
                              key.toLowerCase() ===
                                  parsed.catalog.toLowerCase() &&
                              id === parsed.id
                      )
                  )
                : data;
            if (!results.length) {
                const answered =
                    !series ||
                    sources.some(({ State }) => State === 'Answered');
                let message = 'IdentifyNoMatches';
                if (!answered) message = 'IdentifyNoProviderAnswered';
                else if (series && hasIds)
                    message = 'IdentifySeriesExactMatchEmpty';
                setStatus(status, message);
                showSourceProblems(searchSources, sources);
                return;
            }

            resultList.replaceChildren(
                ...results.map((result) => {
                    const button = resultButton(result, item.Type);
                    button.addEventListener('click', () => {
                        selected = result;
                        lastResultButton = button;
                        imageCheckbox.checked = !series;
                        setStatus(applyStatus);
                        showSelection(
                            confirm.querySelector('.selectedSearchResult'),
                            result,
                            series
                        );
                        // Keeping the metadata only stores the IDs. A series that never
                        // matched has none to keep.
                        replaceMetadata.checked =
                            series &&
                            !Object.values(item.ProviderIds ?? {}).some(
                                Boolean
                            );
                        if (series) {
                            const heading = confirm.querySelector(
                                '.selectedSearchResult h4'
                            );
                            heading.tabIndex = -1;
                            showPanel(confirm, heading);
                            void requestPreview();
                        } else {
                            showPanel(confirm, applyButton);
                        }
                    });
                    return button;
                })
            );
            setStatus(status);
            // The matches are usable: a provider turned off on purpose is no news.
            showSourceProblems(
                resultSources,
                sources.filter(({ State }) => State !== 'Disabled')
            );
            showPanel(
                resultsPanel,
                layoutManager.tv
                    ? resultList.querySelector('button')
                    : resultsPanel.querySelector('h4')
            );
        } catch {
            if (searchRequest === request)
                setStatus(status, 'IdentifySearchFailed');
        } finally {
            if (searchRequest === request) {
                searchRequest = undefined;
                searchButton.disabled = false;
            }
        }
    });

    function editSearch() {
        showPanel(form, title);
    }

    resultsPanel
        .querySelector('.btnEditSearch')
        .addEventListener('click', editSearch);
    dialog.querySelector('.btnCancel').addEventListener('click', () => {
        if (application) return;
        if (currentPanel === confirm) {
            cancelPreview();
            showPanel(resultsPanel, lastResultButton);
        } else if (currentPanel === resultsPanel) {
            editSearch();
        } else {
            dialogHelper.close(dialog);
        }
    });

    confirm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (application || !selected || (series && !previewRevision)) return;

        applyButton.disabled = true;
        setStatus(applyStatus);
        try {
            application = lookup.applySearchCriteria({
                itemId: item.Id,
                remoteSearchResult: selected,
                replaceAllImages: imageCheckbox.checked,
                ...(series
                    ? {
                          replaceExistingMetadata: replaceMetadata.checked,
                          expectedRevision: previewRevision
                      }
                    : {})
            });
            await application;
            changed = true;
            if (!closed) dialogHelper.close(dialog);
        } catch (error) {
            if (!closed && series && getHttpStatus(error) === 409) {
                cancelPreview();
                setStatus(applyStatus, 'IdentifyPreviewStale');
                retryPreview.classList.remove('hide');
                focusManager.focus(retryPreview);
            } else if (!closed) {
                setStatus(applyStatus, 'IdentifyApplyFailed');
            }
        } finally {
            application = undefined;
            applyButton.disabled = series && !previewRevision;
        }
    });

    dialog.addEventListener('closing', () => {
        closed = true;
        cancelSearch();
        cancelPreview();
    });

    return new Promise((resolve, reject) => {
        dialog.addEventListener(
            'close',
            async () => {
                try {
                    await application;
                } catch {
                    // The apply handler reports the failure while the dialog is open.
                }
                if (changed) {
                    resolve();
                } else {
                    reject();
                }
            },
            { once: true }
        );
        dialogHelper.open(dialog);
        if (series) focusManager.focus(title);
    });
}

export async function show(itemId, serverId) {
    loading.show();
    let dialog;
    let item;
    let lookup;
    let library;
    try {
        const api = ServerConnections.getTesserafinApi(serverId);
        library = getLibraryApi(api);
        lookup = new ItemLookupApi(
            api.configuration,
            undefined,
            api.axiosInstance
        );
        ({ data: item } = await library.getItem({ itemId }));
        dialog = dialogHelper.createDialog({
            size: layoutManager.tv ? 'fullscreen' : 'small',
            removeOnClose: true,
            scrollY: false
        });
        dialog.classList.add('formDialog', 'recordingDialog', 'identifyDialog');
        dialog.innerHTML = globalize.translateHtml(template, 'core');
        if (layoutManager.tv) {
            scrollHelper.centerFocus.on(
                dialog.querySelector('.formDialogContent'),
                false
            );
        }
    } catch (error) {
        toast(globalize.translate('IdentifySearchFailed'));
        throw error;
    } finally {
        loading.hide();
    }

    return initializeDialog(dialog, item, lookup, library);
}

export default { show };
