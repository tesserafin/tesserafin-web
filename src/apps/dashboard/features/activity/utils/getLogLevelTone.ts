import { LogLevel } from 'lib/tesserafin-sdk';

const getLogLevelTone = (level: LogLevel) => {
    switch (level) {
        case LogLevel.Information:
            return 'info';
        case LogLevel.Warning:
            return 'warning';
        case LogLevel.Error:
        case LogLevel.Critical:
            return 'danger';
    }
};

export default getLogLevelTone;
