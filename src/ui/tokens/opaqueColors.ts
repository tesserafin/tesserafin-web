/**
 * The colours as the browser paints them over `background`, as `[red, green, blue]`. For whoever
 * cannot read CSS: a native client, or a library that mixes colours itself.
 */
export function opaqueColors<Name extends string>(
    colors: Readonly<Record<Name, string>>,
    background: string,
    under = '#000'
): Record<Name, readonly [number, number, number]> {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Cannot resolve colours');
    return Object.fromEntries(
        Object.entries<string>(colors).map(([name, color]) => {
            for (const layer of [under, background, color]) {
                ctx.fillStyle = layer;
                ctx.fillRect(0, 0, 1, 1);
            }
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return [name, [r, g, b]];
        })
    ) as Record<Name, [number, number, number]>;
}
