import type { MediaStream } from 'lib/tesserafin-sdk/generated/models/media-stream';

function language(stream: MediaStream) {
    const code = stream.Language?.trim().toLowerCase();
    return code === 'und' ? undefined : code;
}

function similarity(source: MediaStream, stream: MediaStream) {
    let score = 0;
    if (source.Title && source.Title === stream.Title) score += 4;
    if (source.DisplayTitle && source.DisplayTitle === stream.DisplayTitle)
        score += 2;
    if (source.Codec && source.Codec === stream.Codec) score += 1;
    return score;
}

// Stream indices belong to a single file. Only rank alternatives once we know
// they express the same language and role. Leave unavailable choices to the server.
export function nextTrackIndex(
    type: 'Audio' | 'Subtitle',
    selected: number | null | undefined,
    previous: MediaStream[] | null | undefined,
    upcoming: MediaStream[] | null | undefined
): number | undefined {
    if (selected == null) return;
    if (selected === -1 && type === 'Subtitle') return -1;

    const source = previous?.find(
        (stream) => stream.Type === type && stream.Index === selected
    );
    if (!source || !upcoming) return;

    const wanted = language(source);
    if (!wanted) return;

    let bestIndex: number | undefined;
    let bestScore = -1;
    for (const stream of upcoming) {
        if (
            stream.Type !== type ||
            stream.Index == null ||
            stream.Index < 0 ||
            language(stream) !== wanted ||
            !!stream.IsForced !== !!source.IsForced ||
            !!stream.IsHearingImpaired !== !!source.IsHearingImpaired
        )
            continue;

        const score = similarity(source, stream);
        if (score > bestScore) {
            bestScore = score;
            bestIndex = stream.Index;
        }
    }
    return bestIndex;
}
