/** What only the machine itself reaches: its own name for itself, and the networks that Docker makes. */
const HIDDEN =
    /^((.+\.)?localhost|0\.0\.0\.0|127(\.\d+){3}|\[::1?\]|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/;

const isReachable = (address: string) => {
    const url = URL.parse(address);
    return !!url?.host && !HIDDEN.test(url.hostname);
};

/**
 * The address that the other devices of the home can open.
 *
 * @param opened The address this browser uses. It works from another device, unless this browser runs on
 *     the server's own machine.
 * @param own The address the server gives as its own.
 * @returns Nothing when it is not certain: a wrong address costs more than a missing one.
 */
export const homeAddress = (opened: string, own?: string | null) =>
    [opened, own].find((address) => address && isReachable(address));
