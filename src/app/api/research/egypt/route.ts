import { enqueueSearch, getHotels, pollUntilComplete } from '@/lib/leveltravel';
import {
  dateWindow,
  familyQuery,
  resorts,
  shift,
  ttl,
  type Resort,
  type Snapshot,
  type Offer,
} from '@/lib/egypt-search';

type Result = {
  hotel: { id: number; city: string; name: string };
  min_price_start_date: string;
  min_price_nights: number;
  surcharge?: number | null;
  pansion_prices?: Record<string, number>;
};
async function offers(date: string, resort: Resort) {
  const { request_id } = await enqueueSearch(familyQuery(date, resort));
  await pollUntilComplete(request_id, 45000);
  const { hotels }: { hotels: Result[] } = await getHotels(request_id);
  const unique = new Map<number, Offer>();
  for (const h of hotels) {
    const city = h.hotel.city.trim();
    if (city !== resort.name && !(resort.city === 'Hurghada' && city === 'Хургада (город)')) continue;
    if (h.min_price_start_date !== date || h.min_price_nights !== 7 || h.surcharge) continue;
    const prices = Object.fromEntries(
      Object.entries(h.pansion_prices ?? {}).filter(([, n]) => Number.isFinite(n) && n > 0),
    );
    if (Object.keys(prices).length) unique.set(h.hotel.id, { name: h.hotel.name.split(' (Ex')[0], prices });
  }
  return [...unique.values()];
}

// Share simultaneous lookups within this process. No session or visitor data.
const cache = new Map<string, Snapshot>();
const inFlight = new Map<string, Promise<Snapshot>>();
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const date = query.get('date') ?? '';
  const { min, max } = dateWindow();
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < min ||
    date > max ||
    !Number.isFinite(Date.parse(date)) ||
    shift(date, 0) !== date
  )
    return Response.json({ error: 'Некорректная дата' }, { status: 400 });
  const now = Date.now();
  for (const [key, value] of cache) if (now - value.checked >= ttl) cache.delete(key);
  const saved = cache.get(date);
  const headers = { 'Cache-Control': 'no-store' };
  if (saved && (query.get('force') !== '1' || now - saved.checked < 30000))
    return Response.json(saved, { headers });
  let task = inFlight.get(date);
  if (!task) {
    if (inFlight.size >= 4) return Response.json({ error: 'Повторите поиск позже' }, { status: 503 });
    task = Promise.all(resorts.map((r) => offers(date, r)))
      .then((rows) => {
        const snapshot = { date, checked: Date.now(), rows };
        cache.set(date, snapshot);
        return snapshot;
      })
      .finally(() => inFlight.delete(date));
    inFlight.set(date, task);
  }
  try {
    return Response.json(await task, { headers });
  } catch {
    return Response.json({ error: 'Не удалось получить цены' }, { status: 503 });
  }
}
