import type { TesserafinApi } from './client';
import type { OutboundWebSocketMessage } from './generated/models/outbound-web-socket-message';
import { SessionMessageType } from './generated/models/session-message-type';

const periodicTypes = new Set<string>([
    SessionMessageType.ActivityLogEntry,
    SessionMessageType.ScheduledTasksInfo,
    SessionMessageType.Sessions
]);

export type SubscriptionIntervals = Partial<Record<SessionMessageType, string>>;
type Listener = {
    receive: (message: OutboundWebSocketMessage) => void;
    interval?: string;
};

export class ConnectionSocket {
    private readonly listeners = new Map<string, Set<Listener>>();
    private socket?: WebSocket;
    private attempt?: AbortController;
    private retryTimer?: ReturnType<typeof setTimeout>;
    private keepAliveTimer?: ReturnType<typeof setInterval>;
    private delay = 1000;

    constructor(private readonly api: TesserafinApi) {}

    subscribe(
        types: readonly SessionMessageType[],
        receive: Listener['receive'],
        intervals?: SubscriptionIntervals
    ): () => void {
        const subscriptions = [...new Set(types)].map((type) => {
            const listener = { receive, interval: intervals?.[type] };
            const existing = this.listeners.get(type);
            if (existing) {
                existing.add(listener);
            } else {
                this.listeners.set(type, new Set([listener]));
                this.start(type, listener);
            }
            return { type, listener };
        });
        void this.connect();

        return () => {
            for (const { type, listener } of subscriptions) {
                const remaining = this.listeners.get(type);
                if (!remaining?.delete(listener)) continue;
                if (!remaining.size) {
                    this.listeners.delete(type);
                    if (periodicTypes.has(type)) this.send(`${type}Stop`);
                }
            }
            if (!this.listeners.size) this.disconnect();
        };
    }

    reconnect(): void {
        this.disconnect();
        void this.connect();
    }

    disconnect(): void {
        const socket = this.socket;
        this.socket = undefined;
        this.attempt?.abort();
        this.attempt = undefined;
        clearTimeout(this.retryTimer);
        this.retryTimer = undefined;
        clearInterval(this.keepAliveTimer);
        this.delay = 1000;
        socket?.close();
    }

    private async connect(): Promise<void> {
        if (
            !this.api.accessToken ||
            !this.listeners.size ||
            this.socket ||
            this.attempt ||
            this.retryTimer
        )
            return;

        const attempt = new AbortController();
        this.attempt = attempt;
        const configuration = this.api.configuration;
        const target = new URL(this.api.getUri('/socket'));
        target.protocol = target.protocol === 'https:' ? 'wss:' : 'ws:';
        try {
            const { WebSocketTicketsApi } = await import(
                './generated/api/web-socket-tickets-api'
            );
            if (attempt.signal.aborted) return;
            const { data } = await new WebSocketTicketsApi(
                configuration,
                undefined,
                this.api.axiosInstance
            ).mintWebSocketTicket({ signal: attempt.signal });
            if (attempt.signal.aborted) return;
            if (!data.Value) {
                this.retry();
                return;
            }
            target.searchParams.set('webSocketTicket', data.Value);
            this.attach(new WebSocket(target));
        } catch {
            if (!attempt.signal.aborted) this.retry();
        } finally {
            if (this.attempt === attempt) this.attempt = undefined;
        }
    }

    private attach(socket: WebSocket): void {
        this.socket = socket;
        socket.addEventListener('open', () => {
            if (this.socket !== socket) return;
            this.delay = 1000;
            for (const [type, listeners] of this.listeners) {
                this.start(type, listeners.values().next().value);
            }
        });
        socket.addEventListener('message', ({ data }) => {
            if (this.socket !== socket || typeof data !== 'string') return;
            let message: OutboundWebSocketMessage;
            try {
                message = JSON.parse(data);
            } catch {
                return;
            }
            if (!message) return;
            if (
                message.MessageType === SessionMessageType.ForceKeepAlive &&
                typeof message.Data === 'number' &&
                message.Data > 0
            ) {
                // The server drops a socket that it has not heard for that many seconds. It says so
                // again before it does: a browser slows the timers of a page that is not shown.
                const answer = () => this.send(SessionMessageType.KeepAlive);
                answer();
                clearInterval(this.keepAliveTimer);
                this.keepAliveTimer = setInterval(answer, message.Data * 500);
                return;
            }
            for (const listener of this.listeners.get(message.MessageType) ??
                []) {
                listener.receive(message);
            }
        });
        socket.addEventListener('close', () => {
            if (this.socket !== socket) return;
            this.socket = undefined;
            clearInterval(this.keepAliveTimer);
            this.retry();
        });
    }

    private retry(): void {
        if (!this.listeners.size || !this.api.accessToken || this.retryTimer)
            return;
        this.retryTimer = setTimeout(() => {
            this.retryTimer = undefined;
            void this.connect();
        }, this.delay);
        this.delay = Math.min(this.delay * 1.5, 300_000);
    }

    private start(type: string, listener?: Listener): void {
        if (periodicTypes.has(type)) {
            this.send(`${type}Start`, listener?.interval ?? '0,1000');
        }
    }

    private send(type: string, data?: string): void {
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({ MessageType: type, Data: data }));
        }
    }
}
