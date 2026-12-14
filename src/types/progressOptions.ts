import type { UserItemDataDto } from 'lib/tesserafin-sdk/generated/models/user-item-data-dto';

export interface ProgressOptions {
    containerClass: string;
    type?: string | null;
    userData?: UserItemDataDto;
    mediaType?: string;
}
