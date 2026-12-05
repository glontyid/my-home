import { demoTimeZone } from '../data/demoJournal';
import { heaterPower } from '../data/devices';
import { hour } from './time';

export const formatNumber = (value: number, precision = 2): string =>
    new Intl.NumberFormat('ru-RU', { maximumFractionDigits: precision }).format(value);

export const formatDuration = (ms: number, seconds = false): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const remainingSeconds = totalSeconds % 60;
    const showSeconds = seconds || (hours === 0 && (minutes === 0 || remainingSeconds !== 0));

    return [hours ? `${hours} ч` : '', minutes || hours ? `${minutes} мин` : '', showSeconds ? `${remainingSeconds} с` : '']
        .filter(Boolean)
        .join(' ');
};

const dateTimeOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;
const dateTime = new Intl.DateTimeFormat('ru-RU', dateTimeOptions);
const demoDateTime = new Intl.DateTimeFormat('ru-RU', { ...dateTimeOptions, timeZone: demoTimeZone });

export const formatDateTime = (at: number, demo: boolean): string => {
    return (demo ? demoDateTime : dateTime).format(at);
};

export const formatEnergy = (ms: number): string => formatNumber((ms / hour) * heaterPower, 4);
