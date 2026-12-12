import type { Journal } from '../types/JournalType';

export const demoTimeZone = 'Europe/Samara';
export const demoUtcOffsetHours = 4;
export const demoDate = Date.parse('2026-12-05T10:39:00+04:00');

export const demoJournal = (): Journal => {
    const result: Journal = {
        events: [],
        experiments: [],
        readings: [],
        electricityReadings: [],
        bills: [],
        active: { gas: '', electric: '' },
        measurementBreaks: { gas: [], electric: [] },
    };
    result.experiments = [
        {
            id: 'pump1',
            device: 'electric',
            name: 'Бойлер с насосом',
            temperature: 60,
            pump: '1',
            note: '5 декабря. Насос работал на первой скорости.',
        },
        {
            id: 'pumpOff',
            device: 'electric',
            name: 'Бойлер без насоса',
            temperature: 58,
            pump: 'off',
            note: '5 декабря. В 10:37 ТЭН отключился после поворота термостата. Окончание следующего нагрева в чате не указано.',
        },
        {
            id: 'gas65',
            device: 'gas',
            name: 'Наблюдения за котлом',
            temperature: 65,
            pump: 'unknown',
            note: '4 декабря. Зафиксированы отдельные длительности: нагрев 14 мин, простой 1 мин и 1 мин 10 сек. Точное время событий не записано, поэтому эти наблюдения приведены здесь текстом.',
        },
    ];
    const times = ['09:14', '09:19', '09:21', '09:27', '09:29', '09:34', '09:39', '10:37', '10:39'];
    result.events = times.map((time, index) => ({
        id: 'demo-' + index,
        device: 'electric',
        experiment: index < 7 ? 'pump1' : 'pumpOff',
        at: Date.parse('2026-12-05T' + time + ':00+04:00'),
        on: [1, 3, 5, 8].includes(index),
        forced: index === 7,
        note: index === 7 ? 'Отключение поворотом термостата' : '',
    }));
    return result;
};
