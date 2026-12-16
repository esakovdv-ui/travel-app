import { mkdir, writeFile, rename, stat } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';

const dir = 'storage/kuda';
async function reference(path) {
  const response = await fetch('https://api.level.travel/references/' + path, {
    headers: {
      Authorization: 'Token token="' + process.env.LEVEL_TRAVEL_API_KEY + '"',
      Accept: 'application/vnd.leveltravel.v3.7',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  if (response.status === 422 && /Too many hotels/i.test(data.error)) return null;
  if (!response.ok || !data.success) throw new Error('Level reference HTTP ' + response.status);
  return data;
}

export async function geography() {
  const { countries } = await reference('destinations');
  return countries.map((c) => ({
    id: c.id,
    iso: c.iso2,
    ru: c.name_ru.trim(),
    en: c.name_en.trim(),
    places: c.cities.map((p) => ({ id: p.id, ru: p.name_ru.trim(), en: p.name_en.trim() })),
  }));
}

// Split large regions only when the supplier reports its size limit.
async function collect(ids, country, hotels) {
  if (!ids.length) return;
  const result = await reference('hotels?region_ids=' + ids.join(','));
  if (!result) {
    if (ids.length === 1) {
      if (ids[0] !== country.id) {
        console.warn('Region too large', ids[0]);
        return;
      }
      ids = country.places.map((p) => p.id).filter((id) => id !== country.id);
    }
    const mid = Math.ceil(ids.length / 2);
    if (mid === 0) return;
    await collect(ids.slice(0, mid), country, hotels);
    await collect(ids.slice(mid), country, hotels);
    return;
  }
  for (const h of result.hotels) {
    if (h.country_id === country.id && h.name && h.id)
      hotels.set(h.id, { id: h.id, name: h.name.trim(), stars: h.stars, city: h.city_id });
  }
}

export async function warm(countries) {
  if (!process.env.LEVEL_TRAVEL_API_KEY) return;
  await mkdir(dir, { recursive: true });
  const priority = ['TR', 'EG', 'AB', 'BY', 'AE', 'TH', 'RU', 'VN', 'MV'];
  const order = (c) => priority.indexOf(c.iso) + 1 || 100;
  for (const c of [...countries].sort((a, b) => order(a) - order(b))) {
    const file = dir + '/' + c.iso + '.json';
    const old = await stat(file).catch(() => null);
    if (old && Date.now() - old.mtimeMs < 7 * 86400000) continue;
    try {
      const hotels = new Map();
      await collect([c.id], c, hotels);
      if (!hotels.size) continue;
      const temp = file + '.' + process.pid + '.tmp';
      await writeFile(temp, JSON.stringify([...hotels.values()]));
      await rename(temp, file);
      console.info('Hotel catalog', c.iso, hotels.size);
    } catch (error) {
      console.warn('Hotel catalog unavailable', c.iso, error.message);
    }
    await pause(300);
  }
}
