import React from 'react';

import browser from 'scripts/browser';
import type { PlayTarget } from 'types/playTarget';
import { Icon } from 'ui/components/Icon/Icon';

const PlayTargetIcon = ({ target }: { target: PlayTarget }) => {
    if (!target.deviceType && target.isLocalPlayer) {
        if (browser.tv) {
            return <Icon name='tv' />;
        } else if (browser.mobile) {
            return <Icon name='smartphone' />;
        }
        return <Icon name='computer' />;
    }

    switch (target.deviceType) {
        case 'smartphone':
            return <Icon name='smartphone' />;
        case 'tablet':
            return <Icon name='tablet' />;
        case 'desktop':
            return <Icon name='computer' />;
        case 'cast':
            return <Icon name='cast' />;
        case 'tv':
            return <Icon name='tv' />;
        default:
            return <Icon name='devices' />;
    }
};

export default PlayTargetIcon;
