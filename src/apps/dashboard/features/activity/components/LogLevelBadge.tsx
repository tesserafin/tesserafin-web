import type { LogLevel } from 'lib/tesserafin-sdk';
import globalize from 'lib/globalize';
import { Badge } from 'ui/components/Badge/Badge';

import getLogLevelTone from '../utils/getLogLevelTone';

const LogLevelBadge = ({ level }: { level: LogLevel }) => (
    <Badge tone={getLogLevelTone(level)}>
        {globalize.translate(`LogLevel.${level}`)}
    </Badge>
);

export default LogLevelBadge;
