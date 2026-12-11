const billMonthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const rublesFormat = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });

export const formatBillMonth = (month: string): string => billMonthFormat.format(new Date(`${month}-01T00:00:00Z`));
export const formatBillAmount = (kopecks: number): string => rublesFormat.format(kopecks / 100);
