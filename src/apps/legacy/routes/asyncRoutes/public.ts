import { AsyncRoute } from 'components/router/AsyncRoute';
import { AppType } from 'constants/appType';

export const ASYNC_PUBLIC_ROUTES: AsyncRoute[] = [
    { path: 'forgotpassword', page: 'session/forgotPassword' },
    // The sign-in page (web#374) is modern on every layout: public routes are shared.
    { path: 'login', type: AppType.Modern }
];
