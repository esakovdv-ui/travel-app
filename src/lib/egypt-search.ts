export const resorts = [
  { name: 'Хургада', city: 'Hurghada', destination: 'Хургаду' },
  { name: 'Шарм-эль-Шейх', city: 'Sharm el-Sheikh', destination: 'Шарм-эль-Шейх' },
] as const;
export type Resort = (typeof resorts)[number];
export type Offer = { name: string; prices: Record<string, number> };
export type Snapshot = { date: string; checked: number; rows: Offer[][] };
export const ttl = 15 * 60 * 1000;

export function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}
export function dateWindow() {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Moscow' });
  return {
    min: shift(today, 1),
    max: shift(today, 180),
    initial: today < '2027-01-30' && shift(today, 180) >= '2027-01-30' ? '2027-01-30' : shift(today, 30),
  };
}

export function familyQuery(date: string, resort: Resort) {
  const display = (iso: string) => iso.split('-').reverse().join('.');
  const start = display(date),
    end = display(shift(date, 7));
  return {
    fromCity: 'Moscow',
    toCity: resort.city,
    toCountry: 'EG',
    startDateFrom: start,
    startDateTill: start,
    endDateFrom: end,
    endDateTill: end,
    adults: 2,
    kids: 1,
    kidsAges: '8',
    searchType: 'package' as const,
  };
}

export function tourHref(date: string, resort: Resort, priceMax: number, meal: string) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...familyQuery(date, resort), priceMax, meal }))
    params.set(k, String(v));
  return '/tours?' + params;
}
