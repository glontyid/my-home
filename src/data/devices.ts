import type { Device } from '../types/JournalType';

export const deviceList = ['gas', 'electric'] as const satisfies readonly Device[];
export const devices = { gas: 'Газовый котёл', electric: 'Электробойлер' };
export const pumpLabels: Record<string, string> = {
    unknown: 'Не указана',
    off: 'Выключен',
    '1': 'Скорость 1',
    '2': 'Скорость 2',
    '3': 'Скорость 3',
};
export const heaterPower = 2;
