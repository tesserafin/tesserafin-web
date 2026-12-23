/**
 * 128 random bits, in hex. Unlike `crypto.randomUUID`, this also works on a page served over plain
 * HTTP, which is how many home servers are reached.
 */
export function randomId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
        ''
    );
}
