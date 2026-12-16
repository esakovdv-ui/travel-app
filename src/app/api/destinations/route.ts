import { readFile, stat } from 'node:fs/promises';
import countries from '@/data/kuda.json';
import { layout, parents, normalize, type Choice } from '@/lib/kuda';
import { warm } from '../../../../scripts/kuda-catalog.mjs';

type Hotel = { id: number; name: string; stars: number; city: number; text: string };
type Catalog = { updated: number; hotels: Hotel[] };
const data = new Map<string, Catalog>();
const cities = new Map(countries.flatMap((c) => c.places.map((p) => [p.id, p.ru] as const)));
// Editorial order for ambiguous short searches. Exact hotel names take precedence.
const preferred = [42809, 42410, 6652, 9013460, 9019933, 9015770];
const letters = 'абвгдежзийклмнопрстуфхцчшщъыьэюя';
const sounds = 'a b v g d e zh z i y k l m n o p r s t u f h ts ch sh sch - y - e yu ya'.split(' ');
function latin(value: string) {
  return normalize(value)
    .replace(/[а-я]/g, (c) => sounds[letters.indexOf(c)] ?? c)
    .replace(/-/g, '')
    .replace(/x/g, 'ks')
    .replace(/hotel/g, 'otel');
}

let loading: Promise<void> | undefined;
let checkAt = 0;
let retryAt = 0;
async function refresh() {
  let stale = false;
  for (const { iso } of countries) {
    const file = 'storage/kuda/' + iso + '.json';
    try {
      const updated = (await stat(file)).mtimeMs;
      if (Date.now() - updated > 7 * 86400000) stale = true;
      if (data.get(iso)?.updated === updated) continue;
      const hotels: Hotel[] = JSON.parse(await readFile(file, 'utf8'));
      for (const hotel of hotels) hotel.text = latin(hotel.name);
      data.set(iso, { updated, hotels });
    } catch {
      stale = true;
    }
  }
  checkAt = Date.now() + (data.size === countries.length ? 60000 : 3000);
  if (stale && Date.now() > retryAt) {
    retryAt = Date.now() + 3600000;
    void warm(countries).catch(() => console.warn('Hotel catalog unavailable'));
  }
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (raw.length > 80) return Response.json({ error: 'query too long' }, { status: 400 });
  if (Date.now() > checkAt) {
    loading ??= refresh().finally(() => {
      loading = undefined;
    });
    await loading;
  }
  const query = latin(raw);
  const hits: { hotel: Hotel; iso: string; score: number }[] = [];
  if (query.length >= 3) {
    const words = query.split(' ');
    const alt = latin(layout(raw));
    for (const [iso, { hotels }] of data) {
      const country = latin(countries.find((c) => c.iso === iso)?.ru ?? '');
      for (const h of hotels) {
        const name = h.text;
        let score =
          name === query
            ? 0
            : name.startsWith(query + ' ')
              ? 1
              : name.startsWith(query)
                ? 2
                : name.includes(' ' + query)
                  ? 3
                  : 10;
        if (score === 10 && words.length > 1 && words.some((w) => w.length >= 3 && name.includes(w))) {
          const city = cities.get(h.city) ?? '';
          const context = name + ' ' + latin(city + ' ' + (parents[city] ?? '')) + ' ' + country;
          if (words.every((w) => context.includes(w))) score = 4;
        }
        if (score === 10 && alt.length >= 3 && name.startsWith(alt)) score = 5;
        if (score === 10) continue;
        score = score * 1000 + (5 - (h.stars || 0)) * 100 + Math.min(name.length, 99);
        const pin = preferred.indexOf(h.id);
        if (pin >= 0 && score >= 1000 && score < 5000) score = 900 + pin;
        if (hits.length === 24 && hits[23].score <= score) continue;
        hits.push({ hotel: h, iso, score });
        hits.sort((a, b) => a.score - b.score);
        if (hits.length > 24) hits.pop();
      }
    }
  }
  const hotels: Choice[] = hits.map(({ hotel: h, iso }) => ({
    label: h.name,
    kind: 'Отель',
    toCountry: iso,
    hotelId: String(h.id),
    detail: [
      h.stars ? h.stars + '★' : '',
      cities.get(h.city),
      parents[cities.get(h.city) ?? ''],
      countries.find((c) => c.iso === iso)?.ru,
    ]
      .filter(Boolean)
      .join(' · '),
  }));
  return Response.json({ hotels, partial: data.size < countries.length });
}
