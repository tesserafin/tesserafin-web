const part = (percent: number) => Math.min(1, Math.max(0, percent / 100));

/** Where a bar is, for `Progress.scss`: both from 0 to 100. */
export const progressStyle = (value = 0, buffer?: number) => ({
    '--rf-progress-at': part(value),
    ...(buffer === undefined ? {} : { '--rf-progress-to': part(buffer) })
});
