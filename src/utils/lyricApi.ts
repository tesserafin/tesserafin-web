import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import { LyricApi } from 'lib/tesserafin-sdk/generated/api/lyric-api';

/** The generated lyric API for a connection; its configuration carries the server URL and the authorization. */
export const getLyricApi = (api: TesserafinApi): LyricApi =>
    new LyricApi(api.configuration, undefined, api.axiosInstance);
