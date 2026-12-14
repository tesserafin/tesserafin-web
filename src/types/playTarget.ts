import type { MediaType } from 'lib/tesserafin-sdk/generated/models/media-type';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models/user-dto';

export interface PlayTarget {
    id: string;
    name: string;
    appName?: string;
    playerName?: string;
    deviceType?: string;
    isLocalPlayer?: boolean;
    playableMediaTypes: MediaType[];
    supportedCommands?: string[];
    user?: UserDto;
}
