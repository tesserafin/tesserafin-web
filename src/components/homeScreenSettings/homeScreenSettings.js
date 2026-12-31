import escapeHtml from 'escape-html';

import { getUserViewsQuery } from 'hooks/api/useUserViews';
import { ServerConnections } from 'lib/serverConnections';
import { queryClient } from 'utils/query/queryClient';

import focusManager from '../focusManager';
import globalize from '../../lib/globalize';
import loading from '../loading/loading';
import Events from '../../utils/events.ts';
import dom from '../../utils/dom';
import '../listview/listview.scss';
import '../../elements/emby-select/emby-select';
import '../../elements/emby-checkbox/emby-checkbox';
import toast from '../toast/toast';
import template from './homeScreenSettings.template.html';

function renderViews(page, user, result) {
    let folderHtml = '';

    folderHtml += '<div class="checkboxList">';
    folderHtml += result
        .map((i) => {
            let currentHtml = '';

            const id = `chkGroupFolder${i.Id}`;

            const isChecked = user.Configuration.GroupedFolders.includes(i.Id);

            const checkedHtml = isChecked ? ' checked="checked"' : '';

            currentHtml += '<label>';
            currentHtml += `<input type="checkbox" is="emby-checkbox" class="chkGroupFolder" data-folderid="${i.Id}" id="${id}"${checkedHtml}/>`;
            currentHtml += `<span>${escapeHtml(i.Name)}</span>`;
            currentHtml += '</label>';

            return currentHtml;
        })
        .join('');

    folderHtml += '</div>';

    page.querySelector('.folderGroupList').innerHTML = folderHtml;
}

function renderViewOrder(context, user, result) {
    let html = '';

    html += result.Items.map((view) => {
        let currentHtml = '';

        currentHtml += `<div class="listItem viewItem" data-viewid="${view.Id}">`;

        currentHtml +=
            '<span class="material-icons listItemIcon folder_open" aria-hidden="true"></span>';

        currentHtml += '<div class="listItemBody">';

        currentHtml += '<div>';
        currentHtml += escapeHtml(view.Name);
        currentHtml += '</div>';

        currentHtml += '</div>';

        currentHtml += `<button type="button" is="paper-icon-button-light" class="btnViewItemUp btnViewItemMove autoSize" title="${globalize.translate('Up')}"><span class="material-icons keyboard_arrow_up" aria-hidden="true"></span></button>`;
        currentHtml += `<button type="button" is="paper-icon-button-light" class="btnViewItemDown btnViewItemMove autoSize" title="${globalize.translate('Down')}"><span class="material-icons keyboard_arrow_down" aria-hidden="true"></span></button>`;

        currentHtml += '</div>';

        return currentHtml;
    }).join('');

    context.querySelector('.viewOrderList').innerHTML = html;
}

function getPerLibrarySettingsHtml(item, user) {
    const collectionType =
        item.Type === 'CollectionFolder' && item.CollectionType == null
            ? 'mixed'
            : item.CollectionType;

    let html = '';

    let isChecked;

    if (
        item.Type === 'Channel' ||
        collectionType === 'boxsets' ||
        collectionType === 'playlists'
    ) {
        isChecked = !(user.Configuration.MyMediaExcludes || []).includes(
            item.Id
        );
        html += '<div>';
        html += '<label>';
        html += `<input type="checkbox" is="emby-checkbox" class="chkIncludeInMyMedia" data-folderid="${item.Id}"${isChecked ? ' checked="checked"' : ''}/>`;
        html += `<span>${globalize.translate('DisplayInMyMedia')}</span>`;
        html += '</label>';
        html += '</div>';
    }

    const excludeFromLatest = ['playlists', 'livetv', 'boxsets', 'channels'];
    if (!excludeFromLatest.includes(collectionType || '')) {
        isChecked = !user.Configuration.LatestItemsExcludes.includes(item.Id);
        html += '<label class="fldIncludeInLatest">';
        html += `<input type="checkbox" is="emby-checkbox" class="chkIncludeInLatest" data-folderid="${item.Id}"${isChecked ? ' checked="checked"' : ''}/>`;
        html += `<span>${globalize.translate('DisplayInOtherHomeScreenSections')}</span>`;
        html += '</label>';
    }

    if (html) {
        html = `<div class="checkboxListContainer">${html}</div>`;
    }

    if (html) {
        let prefix = '';
        prefix += '<div class="verticalSection">';

        prefix += '<h2 class="sectionTitle">';
        prefix += escapeHtml(item.Name);
        prefix += '</h2>';

        html = prefix + html;
        html += '</div>';
    }

    return html;
}

function renderPerLibrarySettings(context, user, userViews) {
    const elem = context.querySelector('.perLibrarySettings');
    let html = '';

    for (let i = 0, length = userViews.length; i < length; i++) {
        html += getPerLibrarySettingsHtml(userViews[i], user);
    }

    elem.innerHTML = html;
}

function loadForm(context, user, apiClient) {
    context.querySelector('.chkHidePlayedFromLatest').checked =
        user.Configuration.HidePlayedInLatest || false;

    const promise1 = queryClient.fetchQuery(
        getUserViewsQuery(
            ServerConnections.getTesserafinApi(apiClient.serverId()),
            {
                userId: user.Id,
                includeHidden: true
            }
        )
    );
    const promise2 = apiClient.getJSON(
        apiClient.getUrl('UserViews/GroupingOptions', { userId: user.Id })
    );

    Promise.all([promise1, promise2]).then((responses) => {
        renderViewOrder(context, user, responses[0]);

        renderPerLibrarySettings(context, user, responses[0].Items);

        renderViews(context, user, responses[1]);

        loading.hide();
    });
}

function onSectionOrderListClick(e) {
    const target = dom.parentWithClass(e.target, 'btnViewItemMove');

    if (target) {
        const viewItem = dom.parentWithClass(target, 'viewItem');

        if (viewItem) {
            if (target.classList.contains('btnViewItemDown')) {
                const next = viewItem.nextSibling;

                if (next) {
                    viewItem.parentNode.removeChild(viewItem);
                    next.parentNode.insertBefore(viewItem, next.nextSibling);
                    focusManager.focus(e.target);
                }
            } else {
                const prev = viewItem.previousSibling;

                if (prev) {
                    viewItem.parentNode.removeChild(viewItem);
                    prev.parentNode.insertBefore(viewItem, prev);
                    focusManager.focus(e.target);
                }
            }
        }
    }
}

function getCheckboxItems(selector, context, isChecked) {
    const inputs = context.querySelectorAll(selector);
    const list = [];

    for (let i = 0, length = inputs.length; i < length; i++) {
        if (inputs[i].checked === isChecked) {
            list.push(inputs[i]);
        }
    }

    return list;
}

async function saveUser(context, user, apiClient) {
    user.Configuration.HidePlayedInLatest = context.querySelector(
        '.chkHidePlayedFromLatest'
    ).checked;

    user.Configuration.LatestItemsExcludes = getCheckboxItems(
        '.chkIncludeInLatest',
        context,
        false
    ).map((i) => {
        return i.getAttribute('data-folderid');
    });

    user.Configuration.MyMediaExcludes = getCheckboxItems(
        '.chkIncludeInMyMedia',
        context,
        false
    ).map((i) => {
        return i.getAttribute('data-folderid');
    });

    user.Configuration.GroupedFolders = getCheckboxItems(
        '.chkGroupFolder',
        context,
        true
    ).map((i) => {
        return i.getAttribute('data-folderid');
    });

    const viewItems = context.querySelectorAll('.viewItem');
    const orderedViews = [];
    let i;
    let length;
    for (i = 0, length = viewItems.length; i < length; i++) {
        orderedViews.push(viewItems[i].getAttribute('data-viewid'));
    }

    user.Configuration.OrderedViews = orderedViews;

    await apiClient.updateUserConfiguration(user.Id, user.Configuration);
    // Invalidate all user queries
    void queryClient.invalidateQueries({
        queryKey: ['User', user.Id]
    });
}

function save(instance, context, userId, apiClient, enableSaveConfirmation) {
    loading.show();

    apiClient.getUser(userId).then((user) => {
        saveUser(context, user, apiClient).then(
            () => {
                loading.hide();
                if (enableSaveConfirmation) {
                    toast(globalize.translate('SettingsSaved'));
                }

                Events.trigger(instance, 'saved');
            },
            () => {
                loading.hide();
            }
        );
    });
}

function onSubmit(e) {
    const self = this;
    const apiClient = ServerConnections.getApiClient(self.options.serverId);
    const userId = self.options.userId;

    save(
        self,
        self.options.element,
        userId,
        apiClient,
        self.options.enableSaveConfirmation
    );

    // Disable default form submission
    if (e) {
        e.preventDefault();
    }
    return false;
}

function onChange(e) {
    const chkIncludeInMyMedia = dom.parentWithClass(
        e.target,
        'chkIncludeInMyMedia'
    );
    if (!chkIncludeInMyMedia) {
        return;
    }

    const section = dom.parentWithClass(chkIncludeInMyMedia, 'verticalSection');
    const fldIncludeInLatest = section.querySelector('.fldIncludeInLatest');
    if (fldIncludeInLatest) {
        if (chkIncludeInMyMedia.checked) {
            fldIncludeInLatest.classList.remove('hide');
        } else {
            fldIncludeInLatest.classList.add('hide');
        }
    }
}

function embed(options, self) {
    options.element.innerHTML = globalize.translateHtml(template, 'core');

    options.element
        .querySelector('.viewOrderList')
        .addEventListener('click', onSectionOrderListClick);
    options.element
        .querySelector('form')
        .addEventListener('submit', onSubmit.bind(self));
    options.element.addEventListener('change', onChange);

    if (options.enableSaveButton) {
        options.element.querySelector('.btnSave').classList.remove('hide');
    }

    self.loadData(options.autoFocus);
}

class HomeScreenSettings {
    constructor(options) {
        this.options = options;
        embed(options, this);
    }

    loadData(autoFocus) {
        const self = this;
        const context = self.options.element;

        loading.show();

        const userId = self.options.userId;
        const apiClient = ServerConnections.getApiClient(self.options.serverId);

        apiClient.getUser(userId).then((user) => {
            self.dataLoaded = true;

            loadForm(context, user, apiClient);

            if (autoFocus) {
                focusManager.autoFocus(context);
            }
        });
    }

    submit() {
        onSubmit.call(this);
    }

    destroy() {
        this.options = null;
    }
}

export default HomeScreenSettings;
