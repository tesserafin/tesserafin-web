import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import { APPLIED_DRAFT } from 'themes/chosenTheme';
import {
    DEFAULT_THEME_ID,
    modeOf,
    readChoice,
    themeChoice
} from 'themes/registry';

import appSettings from './appSettings';

// An item and a client of its own: writing display preferences replaces all of them.
const ITEM = 'theme';
const CLIENT = 'tesserafin';

/** What the server takes of a theme from the Theme Studio. */
const STUDIO_MAX_LENGTH = 65536;

const known = (choice?: string | null) =>
    choice && readChoice(choice) ? choice : '';
const knownHere = (choice?: string | null) =>
    choice === APPLIED_DRAFT ? choice : known(choice);
const sized = (studio?: string | null) =>
    studio && studio.length <= STUDIO_MAX_LENGTH ? studio : '';

/** What the account has: an official theme, and one from the Theme Studio, in use or put aside. */
interface Account {
    account: string;
    studio: string;
    aside: string;
}

/** The theme a person chose, for their account and for this device. */
export class AccountTheme implements Account {
    account = DEFAULT_THEME_ID;
    /** The theme published from the Theme Studio, while it is the one of the account. */
    studio = '';
    /** The same, while the account has an official theme: choosing it again brings it back. */
    aside = '';
    private revision = 0;
    private writing: Promise<unknown> = Promise.resolve();
    private readonly cacheKey: string;
    private readonly localKey: string;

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
        const read = (part: string) =>
            appSettings.get(this.cacheKey + part, userId) || '';
        this.account = known(read('')) || DEFAULT_THEME_ID;
        this.studio = read('.studio');
        this.aside = read('.aside');
    }

    /** This device's own choice. Without one, it follows the account. */
    get local(): string {
        return knownHere(appSettings.get(this.localKey, this.userId));
    }

    set local(choice: string) {
        if (choice && !knownHere(choice)) throw new Error('Unknown theme');
        appSettings.set(this.localKey, choice, this.userId);
    }

    private keep(next: Account) {
        Object.assign(this, next);
        const write = (part: string, value: string) =>
            appSettings.set(this.cacheKey + part, value, this.userId);
        write('', next.account);
        write('.studio', next.studio);
        write('.aside', next.aside);
    }

    /** Asks the server what the account has. */
    async refresh() {
        const revision = ++this.revision;
        const { CustomPrefs = {} } = await this.api.getDisplayPreferences(
            ITEM,
            this.userId,
            CLIENT
        );
        if (revision !== this.revision) return;
        const { themeId, mode, studio, aside } = CustomPrefs ?? {};
        const account = themeId
            ? known(themeChoice(themeId, mode ?? undefined))
            : '';
        this.keep({
            account: account || DEFAULT_THEME_ID,
            studio: account ? sized(studio) : '',
            aside: sized(aside)
        });
    }

    /** One write at a time, each from what the one before left. */
    private write(change: (now: Account) => Account) {
        ++this.revision;
        const run = async () => {
            const next = change(this);
            if (!known(next.account)) throw new Error('Unknown theme');
            const [themeId] = next.account.split(':');
            // Kept even if this theme has no such mode, for the next one that does.
            const mode = modeOf(next.account);
            await this.api.updateDisplayPreferences(
                ITEM,
                {
                    CustomPrefs: {
                        themeId,
                        ...(mode && { mode }),
                        ...(next.studio && { studio: next.studio }),
                        ...(next.aside && { aside: next.aside })
                    }
                },
                this.userId,
                CLIENT
            );
            ++this.revision;
            this.keep(next);
        };
        const written = this.writing.then(run);
        this.writing = written.catch(() => undefined);
        return written;
    }

    /** Gives the account a theme from the Theme Studio, over an official one. */
    publish(account: string, studio: string) {
        return this.write(() => ({ account, studio, aside: '' }));
    }

    /** Gives the account an official theme. The one from the Theme Studio is put aside. */
    choose(account: string) {
        return this.write((now) => ({
            account,
            studio: '',
            aside: now.studio || now.aside
        }));
    }

    /** Gives the account the theme from the Theme Studio that was put aside. */
    takeBack() {
        return this.write((now) => ({
            account: now.account,
            studio: now.studio || now.aside,
            aside: ''
        }));
    }
}
