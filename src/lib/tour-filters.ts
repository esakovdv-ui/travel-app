import type { ActiveFilters } from '@/components/tours/filters-panel';
import type { HotelData } from '@/components/tours/hotel-card';

const supportedMeals = new Set(['AI', 'UAI', 'AIL', 'BB', 'HB', 'FB', 'RO']);

export function readTourFilters(params: Pick<URLSearchParams, 'get'>) {
  const max = params.get('priceMax') ?? '';
  const meal = params.get('meal')?.trim().toUpperCase() ?? '';
  return {
    priceMax: /^[1-9]\d{0,8}$/.test(max) ? Number(max) : null,
    meals: supportedMeals.has(meal) ? [meal] : [],
  };
}

// The cheapest package at a hotel may have a different meal plan.
// Keep the original result intact so clearing the filter restores it.
export function matchTourPrice(hotel: HotelData, filters: Pick<ActiveFilters, 'priceMin' | 'priceMax' | 'meals'>): HotelData | null {
  const { priceMin, priceMax, meals } = filters;
  const fits = (price: number) => Number.isFinite(price) && price > 0
    && (priceMin === null || price >= priceMin)
    && (priceMax === null || price <= priceMax);
  if (!meals.length) return fits(hotel.min_price) ? hotel : null;

  let match: string | undefined;
  let amount = Infinity;
  for (const code of meals) {
    const price = hotel.pansion_prices?.[code];
    if (price !== undefined && fits(price) && price < amount) {
      amount = price;
      match = code;
    }
  }
  if (!match) return null;
  return {
    ...hotel,
    min_price: amount,
    pansion_prices: { [match]: amount },
    extras: amount === hotel.min_price ? hotel.extras : { ...hotel.extras, cheap: false, previous_price: null },
  };
}
