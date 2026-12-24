import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import { APPLIED_DRAFT } from 'themes/chosenTheme';
import { DEFAULT_THEME_ID, getThemeEntry } from 'themes/registry';

import appSettings from './appSettings';

// Dedicated item AND client. A display preferences POST replaces the entire
// custom dictionary. Sharing "usersettings" would erase unrelated settings.
const ITEM = 'theme';
const CLIENT = 'tesserafin';

export class AccountTheme {
    private revision = 0;
    private readonly cacheKey: string;
    account: string;
    studio = '';
    private formValue: string;
    private readonly localKey: string;

    get selection() {
        return this.studio ? 'studio' : this.account;
    }

    constructor(
        private readonly api: Pick<
            ApiClient,
            | 'serverId'
            | 'serverAddress'
            | 'getDisplayPreferences'
            | 'updateDisplayPreferences'
        >,
        private readonly userId: string
    ) {
        this.localKey =
            new URL(api.serverAddress(), window.location.href).origin ===
            window.location.origin
                ? 'appTheme'
                : 'appTheme.' + api.serverId();
        this.cacheKey = 'accountTheme.' + api.serverId();
        this.account =
            this.known(appSettings.get(this.cacheKey, userId)) ||
            DEFAULT_THEME_ID;
        this.studio = appSettings.get(this.cacheKey + '.studio', userId) || '';
        this.formValue = this.selection;
    }

    private known(id?: string | null) {
        return id && getThemeEntry(id) ? id : '';
    }

    private knownHere(id?: string | null) {
        return id === APPLIED_DRAFT ? id : this.known(id);
    }

    /** This device's own choice. Without one, it follows the account. */
    get local() {
        return this.knownHere(appSettings.get(this.localKey, this.userId));
    }

    set local(id: string) {
        if (id && !this.knownHere(id)) throw new Error('Unknown theme');
        appSettings.set(this.localKey, id, this.userId);
    }

    beginEdit() {
        this.formValue = this.selection;
        return this.formValue;
    }

    private cache(account: string, studio: string) {
        this.account = account;
        this.studio = studio;
        appSettings.set(this.cacheKey, account, this.userId);
        appSettings.set(this.cacheKey + '.studio', studio, this.userId);
    }

    async refresh() {
        const revision = ++this.revision;
        const prefs = await this.api.getDisplayPreferences(
            ITEM,
            this.userId,
            CLIENT
        );
        if (revision !== this.revision) return;
        const account = this.known(prefs.CustomPrefs?.themeId);
        const studio = prefs.CustomPrefs?.studio;
        this.cache(
            account || DEFAULT_THEME_ID,
            account && studio && studio.length <= 65536 ? studio : ''
        );
    }

    async publish(account: string, studio: string) {
        if (!this.known(account)) throw new Error('Unknown theme');
        ++this.revision;
        await this.api.updateDisplayPreferences(
            ITEM,
            { CustomPrefs: { themeId: account, studio } },
            this.userId,
            CLIENT
        );
        ++this.revision;
        this.cache(account, studio);
    }

    async saveForm(selection: string, local: string) {
        // A foreground refresh may have updated the account while this form was open.
        await this.save(
            selection === this.formValue ? this.selection : selection,
            local
        );
        this.formValue = this.selection;
    }

    async save(account: string, local: string) {
        if (
            (account !== this.selection && !this.known(account)) ||
            (local && !this.knownHere(local))
        )
            throw new Error('Unknown theme');
        if (account !== this.selection) {
            ++this.revision;
            await this.api.updateDisplayPreferences(
                ITEM,
                { CustomPrefs: { themeId: account } },
                this.userId,
                CLIENT
            );
            ++this.revision;
            this.cache(account, '');
        }
        if (this.local !== local) this.local = local;
    }
}
