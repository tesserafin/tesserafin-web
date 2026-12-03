import Events from 'utils/events';

export interface SavedServer {
    Id?: string;
    Name?: string;
    AccessToken?: string | null;
    UserId?: string | null;
    ManualAddress?: string;
    LocalAddress?: string;
    RemoteAddress?: string;
    DateLastAccessed?: number;
    LastConnectionMode?: number;
    manualAddressOnly?: boolean;
}

interface StoredCredentials {
    Servers: SavedServer[];
}

export class Credentials {
    #data: StoredCredentials;

    constructor() {
        try {
            const saved = JSON.parse(
                localStorage.getItem('jellyfin_credentials') || '{}'
            );
            this.#data = { Servers: [], ...saved };
        } catch {
            this.#data = { Servers: [] };
        }
    }

    credentials(value?: StoredCredentials) {
        if (value) {
            localStorage.setItem('jellyfin_credentials', JSON.stringify(value));
            this.#data = value;
            Events.trigger(this, 'credentialsupdated');
        }
        return this.#data;
    }

    clear() {
        this.credentials({ Servers: [] });
    }

    addOrUpdateServer(servers: SavedServer[], server: SavedServer) {
        if (!server.Id) throw new Error('Server ID is required');
        const existing = servers.find(({ Id }) => Id === server.Id);
        if (existing) {
            Object.assign(
                existing,
                Object.fromEntries(
                    Object.entries(server).filter(([, value]) => value != null)
                )
            );
            return existing;
        }
        servers.push(server);
        return server;
    }
}
