import { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

export function createApiClient(
    serverUrl: string,
    appName: string,
    appVersion: string,
    deviceName: string,
    deviceId: string
) {
    return new ApiClient(serverUrl, appName, appVersion, deviceName, deviceId);
}
