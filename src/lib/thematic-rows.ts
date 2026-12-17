import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { unstable_cache } from 'next/cache';
import type { HotelData } from '@/components/tours/hotel-card';
import { enqueueSearch, pollUntilComplete, getHotels } from '@/lib/leveltravel';
import type { WlSearchContext } from '@/lib/wl-link';

/** Отели ряда вместе с контекстом поиска — он нужен ссылкам на WL. */
export interface ThematicRowHotels {
  hotels: HotelData[];
  startDate?: string;
  wl: WlSearchContext;
}

export interface ThematicRowSearch {
  toCountry: string;
  toCity?: string;
  adults: number;
  nightsFrom: number;
  nightsTo: number;
  startOffsetDays: number;
  endOffsetDays: number;
  maxResults: number;
}

export interface ThematicRowConfig {
  id: string;
  title: string;
  description: string;
  eyebrow: string;
  href: string;
  enabled: boolean;
  order: number;
  search: ThematicRowSearch;
}

const CONFIG_PATH = path.join(process.cwd(), 'src/data/thematic-rows.json');

export function readThematicRows(): ThematicRowConfig[] {
  const raw = readFileSync(CONFIG_PATH, 'utf-8');
  return JSON.parse(raw);
}

export function writeThematicRows(rows: ThematicRowConfig[]): void {
  writeFileSync(CONFIG_PATH, JSON.stringify(rows, null, 2), 'utf-8');
}

function rowStart(search: ThematicRowSearch) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + search.startOffsetDays);
  return date.toISOString().slice(0, 10);
}

export function thematicHref(row: ThematicRowConfig, startDate = rowStart(row.search)) {
  // Preserve custom destinations configured by the editor.
  if (row.href !== '/tours') return row.href;
  const { toCountry, toCity, adults, nightsFrom } = row.search;
  const end = new Date(startDate + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + nightsFrom);
  const from = startDate.split('-').reverse().join('.');
  const till = end.toISOString().slice(0, 10).split('-').reverse().join('.');
  const params = new URLSearchParams({
    toCountry, ...(toCity && { toCity }), adults: String(adults), fromCity: 'Moscow',
    startDateFrom: from, startDateTill: from, endDateFrom: till, endDateTill: till,
  });
  return `/tours?${params}`;
}

// Кэшируем каждый ряд на 6 часов
export const fetchRowHotels = unstable_cache(
  async (rowId: string, search: ThematicRowSearch): Promise<ThematicRowHotels> => {
    const startDateStr = rowStart(search);

    const { request_id, search_type } = await enqueueSearch({
      fromCity: 'Moscow',
      toCountry: search.toCountry,
      toCity: search.toCity || undefined,
      adults: search.adults,
      startDate: startDateStr,
      nights: String(search.nightsFrom),
    });

    await pollUntilComplete(request_id, 30000);

    const data = await getHotels(request_id);
    const hotels: HotelData[] = data.hotels ?? [];
    console.log(`[thematic-rows] ${rowId}: ${hotels.length} отелей`);
    return {
      startDate: startDateStr,
      hotels: hotels.slice(0, search.maxResults),
      wl: { searchType: search_type, adults: search.adults, fromCity: 'Moscow' },
    };
  },
  ['thematic-row-hotels'],
  { revalidate: 6 * 60 * 60, tags: ['thematic-rows'] }
);
