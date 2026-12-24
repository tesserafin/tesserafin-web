import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';

import type { DetailItem } from '../adapters/itemDetailsApi';

/** Not translated yet: "Airs Monday at 8:00 PM", and the like. */
export function seriesAirTimeText(item: DetailItem): string {
    if (item.Type !== 'Series') return '';

    let text = '';
    const airDays = (item.AirDays ?? []) as string[];
    if (airDays.length) {
        text +=
            airDays.length === 7
                ? 'daily'
                : airDays.map((day) => `${day}s`).join(',');
    }
    if (item.AirTime) text += ` at ${item.AirTime as string}`;
    if (!text) return '';
    return (item.Status === 'Ended' ? 'Aired ' : 'Airs ') + text;
}

export function birthdayText(item: DetailItem): string {
    const birthday = datetime.parseISO8601Date(item.PremiereDate, true);
    const value = globalize.translate(
        'BirthDateValue',
        birthday.toLocaleDateString()
    );
    if (item.EndDate) return value;
    const years = yearsBetween(birthday, new Date());
    return `${value} ${globalize.translate('AgeValue', years)}`;
}

export function deathDateText(item: DetailItem): string {
    const deathday = datetime.parseISO8601Date(item.EndDate, true);
    const value = globalize.translate(
        'DeathDateValue',
        deathday.toLocaleDateString()
    );
    if (!item.PremiereDate) return value;
    const birthday = datetime.parseISO8601Date(item.PremiereDate, true);
    return `${value} ${globalize.translate('AgeValue', yearsBetween(birthday, deathday))}`;
}

function yearsBetween(start: Date, end: Date): number {
    let years = end.getFullYear() - start.getFullYear();
    const beforeAnniversary =
        end.getMonth() < start.getMonth() ||
        (end.getMonth() === start.getMonth() &&
            end.getDate() < start.getDate());
    if (beforeAnniversary) years -= 1;
    return years;
}
