import globalize from 'lib/globalize';
import { getHttpStatus } from 'utils/httpStatus';

/**
 * The message the sign-in page shows for a failed password or passkey sign-in, from the HTTP status the
 * session client attaches to the error. The server answers 429 once an address has made too many sign-in
 * attempts in a minute (tesserafin/tesserafin#619): saying so keeps a right password from looking wrong.
 */
export const signInErrorMessage = (error: unknown) => {
    const status = getHttpStatus(error);
    if (status === 401) return globalize.translate('MessageInvalidUser');
    if (status === 403) return globalize.translate('MessageUnauthorizedUser');
    if (status === 429)
        return globalize.translate('MessageTooManySignInAttempts');
    return globalize.translate('MessageUnableToConnectToServer');
};
