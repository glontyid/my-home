import type { BillService } from '../../src/types/Bill.ts';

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
const periodPattern = new RegExp(`(?:^|\\s)(?:за\\s+|расч[её]тный\\s+период\\s*:\\s*)(${months.join('|')})\\s+(20\\d{2})`, 'iu');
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

const parseGasStatement = (text: string, month: string) => {
    const lines = text.split('\n');
    const gasRow = /^\s*\d+\s+02\.\s*газоснабжение\s{2,}(.+)$/iu;
    const table = lines.findIndex((line) => /коммунальные услуги\s*$/iu.test(line));
    const serviceIndex = lines.findIndex((line, index) => index > table && gasRow.test(line));
    if (table < 0 || serviceIndex < 0) return null;
    const columns = gasRow
        .exec(lines[serviceIndex]!)?.[1]
        ?.trim()
        .split(/\s{2,}/);
    if (columns?.length !== 6) return null;

    // The final column is the gas service total. Penalties and other services have their own rows.
    const amountKopecks = Math.round(parseNumber(columns[5]!) * 100);
    if (!Number.isSafeInteger(amountKopecks)) return null;

    const meteredPattern = new RegExp(`^\\s*по\\s+сч[её]тчику\\s{2,}(${numeric})\\s{2,}(?:куб\\.\\s*м\\.|м[³3])`, 'iu');
    const quantity = meteredPattern.exec(lines[serviceIndex + 1] ?? '')?.[1];
    const usage = quantity === undefined ? null : parseNumber(quantity);
    return { month, amountKopecks, usage: usage !== null && Number.isFinite(usage) && usage >= 0 ? usage : null };
};

const housingPeriodPattern = new RegExp(`^[ \t]*(${months.join('|')})[ \t]+(20\\d{2})\\b`, 'imu');
const housingTotalPattern = new RegExp(`^[ \t]*к[ \t]+оплате[ \t]+(${numeric})`, 'imu');

const parseHousingStatement = (text: string, subject: string) => {
    const month = parsePeriod(subject);
    const printedPeriod = housingPeriodPattern.exec(text);
    const printedMonth = printedPeriod && parsePeriod(`за ${printedPeriod[1]} ${printedPeriod[2]}`);
    const total = housingTotalPattern.exec(text)?.[1];
    if (!month || (printedMonth && printedMonth !== month) || total === undefined) return null;

    const amountKopecks = Math.round(parseNumber(total) * 100);
    return Number.isSafeInteger(amountKopecks) ? { month, amountKopecks, usage: null } : null;
};

export const parseHousingEmail = (text: string, subject: string) => {
    const month = parsePeriod(subject);
    const total = new RegExp(`^сумма к оплате с уч[её]том задолженности:\\s*(${numeric})`, 'imu').exec(text)?.[1];
    if (!month || total === undefined) return null;
    const amountKopecks = Math.round(parseNumber(total) * 100);
    return Number.isSafeInteger(amountKopecks) ? { month, amountKopecks, usage: null } : null;
};

export const parseDocument = (text: string, meter: BillService, subject = '') => {
    if (meter === 'housing') return parseHousingStatement(text, subject);
    const month = parsePeriod(text);
    if (!month) return null;
    if (meter === 'gas' && /единый лицевой счет|02\.\s*газоснабжение/iu.test(text)) return parseGasStatement(text, month);
    const total = totalPattern.exec(text)?.[1];
    if (total === undefined) return null;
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
