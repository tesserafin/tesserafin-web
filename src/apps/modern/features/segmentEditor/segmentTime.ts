import { TICKS_PER_SECOND } from 'constants/time';

/** `1:05` or `1:01:05`, as a player shows it. */
export function formatTime(ticks: number): string {
    const total = Math.floor(ticks / TICKS_PER_SECOND);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = String(total % 60).padStart(2, '0');
    return hours
        ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
        : `${minutes}:${seconds}`;
}

/** The ticks of `1:05`, `1:01:05` or `65`; `null` for anything else. */
export function parseTime(text: string): number | null {
    if (!/^\d+(:[0-5]?\d){0,2}$/.test(text.trim())) return null;
    return (
        text
            .trim()
            .split(':')
            .reduce((total, part) => total * 60 + Number(part), 0) *
        TICKS_PER_SECOND
    );
}
