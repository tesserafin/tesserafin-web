/**
 * Consolidation step 1, local media journeys (server `docs/playback-path-inventory.md` §4 to §7): a
 * library video (film, episode, home video, music video, trailer) read from a local file plays
 * through `Playback/Sessions` alone, as a direct play, a remux or an SDR transcode; a library audio
 * track plays the same way, as a direct play or as a remux or an AAC transcode on the session's
 * HLS route. A client that declares no HLS output (no MediaSource, no native HLS) is served a remux
 * or a transcode on the session's progressive route instead: one HTTP stream that starts where the
 * playback starts, so a seek re-plans the session at the new position.
 *
 * The chain is `POST Playback/Sessions` → `GET .../Stream` → a route the session owns (its file
 * route for a direct play, its HLS or progressive route for a remux or a transcode), through the generated Tesserafin SDK
 * configured from a `TesserafinApi` - never the `@jellyfin/sdk` `Api` object, never `PlaybackInfo`,
 * never the legacy `createStreamInfo`. The server decides with the v2 engine alone and executes
 * from the plan it retained; this module only plays what the descriptor names. A descriptor that
 * names anything other than a route of this session is not this journey's to play.
 *
 * Two outcomes, and no fallback to `PlaybackInfo` (tesserafin#129 audit W2, decided 2026-11-27):
 *  - `planned`: the server decided a direct play, a remux or a transcode it serves from the
 *    session; the caller plays `streamInfo` and owns `session` until the playback stops.
 *  - a thrown {@link SessionMediaError}: a refusal (`refused`, a 422 whose `reason` the server
 *    names), authentication, authorization, a vanished session, a descriptor that names no route of
 *    the session (a contract error) or any other failure ends the attempt. When releasing the
 *    session also fails, the original error is the one thrown.
 */

import type { AxiosError } from 'axios';

import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import { LibraryApi } from 'lib/tesserafin-sdk/generated/api/library-api';
import { PlaybackApi } from 'lib/tesserafin-sdk/generated/api/playback-api';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import type { MediaSourceInfo } from 'lib/tesserafin-sdk/generated/models/media-source-info';
import type { PlaybackSessionStreamDescriptor } from 'lib/tesserafin-sdk/generated/models/playback-session-stream-descriptor';
import {
    buildRetryMetadata,
    type PlaybackRetryMetadata
} from 'scripts/playbackExecutionDecision';
import {
    buildClientCapabilities,
    buildPlaybackConstraints,
    type PlaybackCapabilityInputs
} from 'scripts/tesserafinPlaybackCapabilities';

const LOG_PREFIX = '[session-media]';

/**
 * A play session id for the file route and every `/Sessions/Playing*` report of this playback:
 * 128 random bits, hex. `crypto.getRandomValues` exists outside secure contexts too (a LAN server
 * over plain HTTP), unlike `crypto.randomUUID`.
 */
export function newSessionMediaPlaySessionId(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export {
    isSessionMediaCandidate,
    type SessionMediaCandidate
} from './sessionMediaCandidate';

export interface SessionMediaParams {
    api: TesserafinApi;
    itemId: string;
    userId: string;
    mediaSourceId?: string | null;
    /** Defaults to {@link newSessionMediaPlaySessionId}. */
    playSessionId?: string;
    playbackAttemptId?: string;
    startPositionTicks?: number;
    maxBitrate?: number | null;
    preferredAudioStreamIndex?: number | null;
    preferredSubtitleStreamIndex?: number | null;
    /** What a retry after an error forbids. Undefined: allowed. */
    allowDirectPlay?: boolean;
    allowDirectStream?: boolean;
    allowVideoStreamCopy?: boolean;
    allowAudioStreamCopy?: boolean;
    capabilityInputs?: PlaybackCapabilityInputs;
}

export interface SessionMediaDeps {
    /** Mints the `Media` capability for the file route (the existing credential broker). */
    mintMediaCapability: (
        itemId: string,
        mediaSourceId: string,
        playSessionId: string
    ) => Promise<string>;
    /** Adds the `Subtitles` capability to a server-relative subtitle url (the existing broker). */
    authorizeSubtitle: (
        relativeUrl: string,
        itemId: string,
        mediaSourceId: string,
        playSessionId: string
    ) => Promise<string>;
    /** Aborted when the play request is replaced or cancelled. */
    signal?: AbortSignal;
    logger?: Pick<Console, 'debug' | 'warn'>;
}

/**
 * The player's own vocabulary for what it is handed: `DirectPlay` for the file as it is,
 * `Transcode` for a stream the server produces - which is what a remux is to the player too (an
 * HLS output with one audio rendition), even though nothing is re-encoded. The server's decision
 * itself is `executionDecision.method`.
 */
export type SessionMediaPlayerMethod = 'DirectPlay' | 'Transcode';

/** What the player is handed: the same fields the legacy player contract reads, built from the
 * session's descriptor only. */
export interface SessionMediaStreamInfo {
    url: string;
    mimeType: string | undefined;
    /** Where in the item the stream's time 0 is: non-zero only for a progressive stream that
     * starts past the beginning (the server cuts it there), 0 for a file or an HLS playlist. */
    transcodingOffsetTicks: number;
    playMethod: SessionMediaPlayerMethod;
    playerStartPositionTicks: number;
    item: BaseItemDto;
    mediaSource: MediaSourceInfo;
    textTracks: SessionMediaTextTrack[];
    mediaType: 'Audio' | 'Video';
    liveStreamId: undefined;
    playSessionId: string;
    title: string | null | undefined;
    executionDecision: {
        source: 'v2';
        /** The playback is served by routes of its session and stays on it until it stops. */
        sessionOwned: true;
        /** The server's decision. */
        method: 'DirectPlay' | 'Remux' | 'Transcode';
        url: string;
        playMethod: SessionMediaPlayerMethod;
        mimeType: string | undefined;
        transcodingOffsetTicks: number;
        playSessionId: string;
        playbackSessionId: string;
        protocol: string | undefined;
        container: string | undefined;
        retry: PlaybackRetryMetadata;
    };
}

export interface SessionMediaTextTrack {
    url: string;
    language: string;
    isDefault: boolean;
    index: number;
    format: string;
}

/**
 * The text subtitle tracks the player offers for a direct-played file, each served by the
 * subtitle route of this item and media source: the same tracks the legacy chain offered, without
 * the `PlaybackInfo` decision that used to name them. ASS/SSA keep their format for the player's
 * renderer; every other text format is delivered as WebVTT. Image subtitles cannot accompany a
 * direct play and are not offered.
 */
export function directPlayTextTracks(
    itemId: string,
    mediaSource: MediaSourceInfo,
    defaultIndex: number | null | undefined
): Array<Omit<SessionMediaTextTrack, 'url'> & { path: string }> {
    return (mediaSource.MediaStreams ?? [])
        .filter(
            (stream) =>
                stream.Type === 'Subtitle' &&
                stream.IsTextSubtitleStream &&
                stream.Index != null
        )
        .map((stream) => {
            const codec = (stream.Codec ?? '').toLowerCase();
            const format = codec === 'ass' || codec === 'ssa' ? codec : 'vtt';
            return {
                path: `/Videos/${itemId}/${encodeURIComponent(mediaSource.Id ?? '')}/Subtitles/${stream.Index}/0/Stream.${format}`,
                language: stream.Language || 'und',
                isDefault: stream.Index === defaultIndex,
                index: stream.Index as number,
                format
            };
        });
}

export interface SessionMediaSession {
    id: string;
    /** DELETE the session. Idempotent; rejects only if the server could not be reached or refused. */
    release: () => Promise<void>;
}

export type SessionMediaOutcome = {
    kind: 'planned';
    streamInfo: SessionMediaStreamInfo;
    session: SessionMediaSession;
};

export type SessionMediaFailure =
    | 'unauthenticated'
    | 'forbidden'
    | 'notFound'
    | 'cancelled'
    | 'refused'
    | 'failed';

export class SessionMediaError extends Error {
    readonly failure: SessionMediaFailure;
    readonly status: number | undefined;
    readonly detail: unknown;
    /** For a `refused` failure, the reason the server named (`reason` of its 422), if any. */
    readonly reason: string | undefined;

    constructor(
        failure: SessionMediaFailure,
        message: string,
        status?: number,
        detail?: unknown,
        reason?: string
    ) {
        super(message);
        this.detail = detail;
        this.reason = reason;
        this.name = 'SessionMediaError';
        this.failure = failure;
        this.status = status;
    }
}

const statusOf = (err: unknown): number | undefined =>
    (err as AxiosError | undefined)?.response?.status;

/** The refusal reason a 422 names (`ProblemDetails` extension `reason`), if it names one. */
const refusalReasonOf = (err: unknown): string | undefined => {
    const reason = (
        (err as AxiosError | undefined)?.response?.data as
            | { reason?: unknown }
            | undefined
    )?.reason;
    return typeof reason === 'string' ? reason : undefined;
};

function classify(
    stage: string,
    err: unknown,
    signal?: AbortSignal
): SessionMediaError {
    if (err instanceof SessionMediaError) return err;
    if (signal?.aborted) {
        return new SessionMediaError(
            'cancelled',
            `${stage}: cancelled`,
            undefined,
            err
        );
    }
    const status = statusOf(err);
    const byStatus: Record<number, SessionMediaFailure> = {
        401: 'unauthenticated',
        403: 'forbidden',
        404: 'notFound'
    };
    const failure: SessionMediaFailure =
        (status !== undefined && byStatus[status]) || 'failed';
    return new SessionMediaError(
        failure,
        `${stage}: ${status ?? 'no response'}`,
        status,
        err
    );
}

function throwIfCancelled(
    signal: AbortSignal | undefined,
    stage: string
): void {
    if (signal?.aborted) {
        throw new SessionMediaError('cancelled', `${stage}: cancelled`);
    }
}

/** The descriptor URL is server-relative; the capability goes in the query, never a durable token. */
function absoluteMediaUrl(
    api: TesserafinApi,
    relative: string,
    capability: string
): string {
    const separator = relative.includes('?') ? '&' : '?';
    return `${api.basePath}${relative.startsWith('/') ? '' : '/'}${relative}${separator}playbackCapability=${encodeURIComponent(capability)}`;
}

function mediaSourceIdOf(descriptorUrl: string): string | null {
    const query = descriptorUrl.split('?')[1] ?? '';
    return new URLSearchParams(query).get('mediaSourceId');
}

/**
 * Which of the session's own routes a descriptor names: its file route (direct play), its HLS
 * media playlist (remux, transcode; live for a Live TV channel), its progressive output (remux,
 * transcode, for a client that declares no HLS output), or none - a url of the existing chain,
 * which this journey never plays.
 */
function sessionRouteOf(
    sessionId: string,
    method: string | undefined,
    descriptor: PlaybackSessionStreamDescriptor
): 'file' | 'hls' | 'progressive' | null {
    const path = (descriptor.Url ?? '').split('?')[0];
    const own = `/Playback/Sessions/${sessionId}/`;
    if (method === 'DirectPlay' && path === `${own}File`) return 'file';
    if (
        (method === 'Remux' || method === 'Transcode') &&
        descriptor.Protocol === 'Hls' &&
        // live.m3u8: a Live TV channel's tuner stream, remuxed or transcoded as it arrives.
        (path === `${own}Hls/main.m3u8` || path === `${own}Hls/live.m3u8`)
    ) {
        return 'hls';
    }
    if (
        (method === 'Remux' || method === 'Transcode') &&
        descriptor.Protocol === 'Http' &&
        !!descriptor.Container &&
        path === `${own}Progressive.${encodeURIComponent(descriptor.Container)}`
    ) {
        return 'progressive';
    }
    return null;
}

/**
 * A progressive stream starts where the playback starts: the server cuts it at `startTimeTicks`,
 * so the element's time 0 is that position (the stream's transcoding offset).
 */
function progressiveUrlFrom(relative: string, startTicks: number): string {
    if (startTicks <= 0) return relative;
    const separator = relative.includes('?') ? '&' : '?';
    return `${relative}${separator}startTimeTicks=${Math.floor(startTicks)}`;
}

/**
 * Plans the playback of a library video through `Playback/Sessions` alone. See the module comment for the
 * three outcomes.
 */
export async function planSessionMedia(
    params: SessionMediaParams,
    deps: SessionMediaDeps
): Promise<SessionMediaOutcome> {
    const logger = deps.logger ?? console;
    const api = params.api;
    const signal = deps.signal;
    const playSessionId =
        params.playSessionId ?? newSessionMediaPlaySessionId();
    const playback = new PlaybackApi(
        api.configuration,
        undefined,
        api.axiosInstance
    );
    const requestOptions = { signal };

    throwIfCancelled(signal, 'start');

    let sessionId: string;
    let method: string | undefined;
    let selectedSubtitle: number | null = null;
    let selectedAudio: number | null = null;
    try {
        const { data } = await playback.createPlaybackSession(
            {
                createPlaybackSessionRequest: {
                    ItemId: params.itemId,
                    UserId: params.userId,
                    MediaSourceId: params.mediaSourceId ?? undefined,
                    PlaySessionId: playSessionId,
                    PlaybackAttemptId: params.playbackAttemptId,
                    Capabilities: buildClientCapabilities(
                        params.capabilityInputs
                    ),
                    Constraints: buildPlaybackConstraints({
                        startTimeTicks: params.startPositionTicks ?? 0,
                        maxBitrate: params.maxBitrate ?? null,
                        preferredAudioStreamIndex:
                            params.preferredAudioStreamIndex ?? null,
                        preferredSubtitleStreamIndex:
                            params.preferredSubtitleStreamIndex ?? null,
                        allowDirectPlay: params.allowDirectPlay,
                        allowDirectStream: params.allowDirectStream,
                        allowVideoStreamCopy: params.allowVideoStreamCopy,
                        allowAudioStreamCopy: params.allowAudioStreamCopy
                    })
                }
            },
            // Deliberately NOT cancellable: once the server may have created the session, only
            // its id lets this client release it. A cancellation that arrives during the POST is
            // honoured as soon as the answer is in (below), by releasing what was created.
            {}
        );
        if (!data.Id) {
            throw new SessionMediaError(
                'failed',
                'POST Playback/Sessions: no session id'
            );
        }
        sessionId = data.Id;
        method = data.Method;
        // The server's own subtitle choice (user preferences, forced/default flags) is the default track.
        selectedSubtitle = data.SelectedStreams?.Subtitle?.Index ?? null;
        selectedAudio = data.SelectedStreams?.Audio ?? null;
    } catch (err) {
        // 422: the server refuses this playback, and says why. It ends the attempt: there is no
        // other chain to try (tesserafin#129 audit W2).
        if (statusOf(err) === 422) {
            throw new SessionMediaError(
                'refused',
                'POST Playback/Sessions: refused',
                422,
                err,
                refusalReasonOf(err)
            );
        }
        throw classify('POST Playback/Sessions', err);
    }

    let released = false;
    const release = async (): Promise<void> => {
        if (released) return;
        released = true;
        try {
            await playback.deletePlaybackSession({ id: sessionId });
        } catch (err) {
            if (statusOf(err) === 404) return; // already gone: released.
            released = false;
            throw err;
        }
    };
    const session: SessionMediaSession = { id: sessionId, release };

    // Every exit below that does not hand the session to the caller releases it. A release failure
    // is logged; the original reason is what the caller sees.
    const abandon = async (reason: unknown): Promise<never> => {
        try {
            await release();
        } catch (releaseError) {
            logger.warn(
                `${LOG_PREFIX} session ${sessionId} could not be released after an abandoned start`,
                releaseError
            );
        }
        throw reason;
    };

    if (signal?.aborted) {
        return abandon(
            new SessionMediaError(
                'cancelled',
                'POST Playback/Sessions: cancelled'
            )
        );
    }

    if (
        method !== 'DirectPlay' &&
        method !== 'Remux' &&
        method !== 'Transcode'
    ) {
        return abandon(
            new SessionMediaError(
                'failed',
                `POST Playback/Sessions: the server decided ${method ?? 'nothing'}`
            )
        );
    }

    let stream: PlaybackSessionStreamDescriptor;
    let route: 'file' | 'hls' | 'progressive' | null;
    try {
        throwIfCancelled(signal, 'decision');
        const { data: descriptor } = await playback.getPlaybackSessionStream(
            { id: sessionId },
            requestOptions
        );
        stream = descriptor as PlaybackSessionStreamDescriptor;
        route = sessionRouteOf(sessionId, method, stream);
    } catch (err) {
        return abandon(classify('descriptor', err, signal));
    }

    try {
        const mediaSourceId = stream.Url ? mediaSourceIdOf(stream.Url) : null;
        if (!stream.Url || !mediaSourceId || route === null) {
            throw new SessionMediaError(
                'failed',
                'GET .../Stream: descriptor names no route of this session'
            );
        }
        const playMethod: SessionMediaPlayerMethod =
            route === 'file' ? 'DirectPlay' : 'Transcode';
        const startTicks = Math.max(0, params.startPositionTicks ?? 0);
        const offsetTicks =
            route === 'progressive' ? Math.floor(startTicks) : 0;

        const library = new LibraryApi(
            api.configuration,
            undefined,
            api.axiosInstance
        );
        const { data: item } = await library.getItem(
            { itemId: params.itemId, userId: params.userId },
            requestOptions
        );
        // A Live TV channel lists no media source of its own: the session plays the tuner stream it
        // opened, which the player only needs to know is live and server-produced.
        const mediaSource =
            item.MediaSources?.find((source) => source.Id === mediaSourceId) ??
            (item.Type === 'TvChannel'
                ? {
                      Id: mediaSourceId,
                      Protocol: 'Http' as const,
                      IsInfiniteStream: true,
                      SupportsTranscoding: true,
                      MediaStreams: []
                  }
                : undefined);
        if (!mediaSource) {
            throw new SessionMediaError(
                'notFound',
                `item ${params.itemId} has no media source ${mediaSourceId}`
            );
        }

        throwIfCancelled(signal, 'capability');
        const capability = await deps.mintMediaCapability(
            params.itemId,
            mediaSourceId,
            playSessionId
        );
        throwIfCancelled(signal, 'capability');

        const url = absoluteMediaUrl(
            api,
            route === 'progressive'
                ? progressiveUrlFrom(stream.Url, offsetTicks)
                : stream.Url,
            capability
        );
        const textTracks: SessionMediaTextTrack[] = [];
        const trackPaths = new Map<number, string>();
        for (const track of directPlayTextTracks(
            params.itemId,
            mediaSource,
            selectedSubtitle ?? params.preferredSubtitleStreamIndex ?? -1
        )) {
            const { path, ...rest } = track;
            trackPaths.set(rest.index, path);
            const authorized = await deps.authorizeSubtitle(
                path,
                params.itemId,
                mediaSourceId,
                playSessionId
            );
            textTracks.push({ ...rest, url: `${api.basePath}${authorized}` });
        }
        throwIfCancelled(signal, 'subtitles');
        logger.debug(
            `${LOG_PREFIX} item ${params.itemId}: ${method} from session ${sessionId} (${route})`
        );
        return {
            kind: 'planned',
            session,
            streamInfo: {
                url,
                mimeType: stream.MimeType ?? undefined,
                transcodingOffsetTicks: offsetTicks,
                playMethod,
                // A progressive stream already starts there: the element starts at its own 0.
                playerStartPositionTicks:
                    route === 'progressive' ? 0 : startTicks,
                item,
                // The server's selected subtitle is the source's default (-1: none).
                mediaSource: {
                    ...mediaSource,
                    // A remux or a transcode is an output of the one audio track the server
                    // selected, as an HLS playlist or one progressive HTTP stream: the player
                    // reads both facts off the media source, as PlaybackInfo used to set them. A
                    // playlist always describes the whole item, so a seek and a resume are the
                    // player's own; a progressive stream is re-planned for a seek.
                    ...(route === 'file'
                        ? {}
                        : {
                              TranscodingSubProtocol:
                                  route === 'hls'
                                      ? ('hls' as const)
                                      : ('http' as const),
                              TranscodingContainer: stream.Container ?? null,
                              DefaultAudioStreamIndex:
                                  selectedAudio ??
                                  mediaSource.DefaultAudioStreamIndex
                          }),
                    DefaultSubtitleStreamIndex:
                        selectedSubtitle ??
                        params.preferredSubtitleStreamIndex ??
                        -1,
                    // ASS/SSA rendering loads the source's embedded fonts from the attachment
                    // route, at the url PlaybackInfo used to set; the player adds the Attachments
                    // capability itself (htmlVideoPlayer renderSsaAss).
                    MediaAttachments: (mediaSource.MediaAttachments ?? []).map(
                        (attachment) => ({
                            ...attachment,
                            DeliveryUrl: `/Videos/${params.itemId}/${encodeURIComponent(mediaSourceId)}/Attachments/${attachment.Index}`
                        })
                    ),
                    // The player reads a text track's delivery off the stream itself, as
                    // PlaybackInfo used to set it: External, at the subtitle route (the player
                    // adds the Subtitles capability through playbackManager.getSubtitleUrl).
                    MediaStreams: (mediaSource.MediaStreams ?? []).map(
                        (stream) => {
                            const track = trackPaths.get(stream.Index ?? -1);
                            return track
                                ? {
                                      ...stream,
                                      DeliveryMethod: 'External',
                                      DeliveryUrl: track,
                                      IsExternalUrl: false
                                  }
                                : stream;
                        }
                    )
                },
                textTracks,
                mediaType: item.MediaType === 'Audio' ? 'Audio' : 'Video',
                liveStreamId: undefined,
                playSessionId: playSessionId,
                title: item.Name,
                executionDecision: {
                    source: 'v2',
                    sessionOwned: true,
                    method,
                    url,
                    playMethod,
                    mimeType: stream.MimeType ?? undefined,
                    transcodingOffsetTicks: offsetTicks,
                    playSessionId: playSessionId,
                    playbackSessionId: sessionId,
                    protocol: stream.Protocol ?? undefined,
                    container: stream.Container ?? undefined,
                    retry: buildRetryMetadata(playMethod, {
                        allowVideoStreamCopy: params.allowVideoStreamCopy,
                        allowAudioStreamCopy: params.allowAudioStreamCopy
                    })
                }
            }
        };
    } catch (err) {
        return abandon(classify('video start', err, signal));
    }
}
