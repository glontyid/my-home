import type { Meter } from '../../src/types/JournalType.ts';

const months = [
    'январ[ья]',
    'феврал[ья]',
    'март(?:а)?',
    'апрел[ья]',
    'ма[йя]',
    'июн[ья]',
    'июл[ья]',
    'август(?:а)?',
    'сентябр[ья]',
    'октябр[ья]',
    'ноябр[ья]',
    'декабр[ья]',
];
const periodPattern = new RegExp(`(?:^|\\s)за\\s+(${months.join('|')})\\s+(20\\d{2})`, 'iu');
const numeric = String.raw`[-−]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[,.]\d+)?`;

export const parsePeriod = (text: string): string | null => {
    const matched = periodPattern.exec(text);
    if (!matched) return null;
    const index = months.findIndex((month) => new RegExp(`^${month}$`, 'iu').test(matched[1]!));
    return index < 0 ? null : `${matched[2]}-${String(index + 1).padStart(2, '0')}`;
};

const parseNumber = (raw: string): number =>
    Number(
        raw
            .replace(/[ \u00a0\u202f]/g, '')
            .replace(',', '.')
            .replace('−', '-')
    );
const totalPattern = new RegExp(
    `(?:итого\\s+к\\s+оплате|всего\\s+к\\s+оплате|сумма\\s+к\\s+оплате|к\\s+оплате\\s+за\\s+газ)\\s*:?\\s*(${numeric})`,
    'iu'
);
const electricityRow = new RegExp(`^\\s*(день|ночь|электроэнергия)(?:[ \\t]{2,}|[ \\t]+(?=\\d))(${numeric})`, 'iu');
const gasUsagePattern = new RegExp(
    `(?:объем|объём|расход)\\s+(?:потребленного\\s+)?газа\\s*[,:(]?\\s*(?:м[³3]\\s*\\)?)?\\s*:?\\s*(${numeric})`,
    'iu'
);

export const parseDocument = (text: string, meter: Meter) => {
    const month = parsePeriod(text);
    const total = totalPattern.exec(text)?.[1];
    if (!month || total === undefined) return null;
    const amountKopecks = Math.round(parseNumber(total) * 100);
    if (!Number.isSafeInteger(amountKopecks)) return null;

    let usage: number | null = null;
    if (meter === 'electricity') {
        const readings = new Map<string, number>();
        const charges = text.split(/итого\s+к\s+оплате\s+за\s+расч[её]тный\s+период/iu)[0]!;
        for (const line of charges.split('\n')) {
            const match = electricityRow.exec(line);
            if (match) readings.set(match[1]!.toLowerCase(), parseNumber(match[2]!));
        }
        const day = readings.get('день');
        const night = readings.get('ночь');
        usage = day !== undefined && night !== undefined ? day + night : (readings.get('электроэнергия') ?? null);
    } else {
        const quantity = gasUsagePattern.exec(text)?.[1];
        usage = quantity === undefined ? null : parseNumber(quantity);
    }
    return { month, amountKopecks, usage: usage !== null && Number.isFinite(usage) && usage >= 0 ? usage : null };
};
