// Run with Node 24: node --test scripts/tour-filters.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchTourPrice, readTourFilters } from '../src/lib/tour-filters.ts';

const hotel = { min_price: 120510, pansion_prices: { HB: 120510, AI: 123453 } };
const filters = query => ({ priceMin: null, ...readTourFilters(new URLSearchParams(query)) });

test('compare the selected meal price to the inclusive budget', () => {
  assert.equal(matchTourPrice(hotel, filters('meal=AI&priceMax=123452')), null);
  const match = matchTourPrice(hotel, filters('meal=AI&priceMax=123453'));
  assert.equal(match.min_price, 123453);
  assert.deepEqual(match.pansion_prices, { AI: 123453 });
  assert.equal(matchTourPrice(hotel, filters('meal=HB&priceMax=120510')).min_price, 120510);
  assert.equal(matchTourPrice(hotel, filters('')), hotel);
  assert.equal(hotel.min_price, 120510);
});

test('missing meals, zero prices and unavailable budgets return no result', () => {
  assert.equal(matchTourPrice(hotel, filters('meal=UAI')), null);
  assert.equal(matchTourPrice({ ...hotel, pansion_prices: { AI: 0 } }, filters('meal=AI')), null);
  assert.equal(matchTourPrice(hotel, filters('priceMax=110000')), null);
});

test('invalid inputs do not set filters, supported codes work in lower case', () => {
  for (const max of ['-1','1e6','NaN','0','180000.5','99999999999999']) {
    assert.deepEqual(filters('priceMax='+max+'&meal=invalid'), filters(''));
  }
  assert.deepEqual(filters('meal=bb&priceMax=180000'), { priceMin: null, priceMax: 180000, meals: ['BB'] });
});

test('multiple choices select the cheapest qualifying meal', () => {
  const multiple = { ...filters(''), meals: ['AI','HB'] };
  assert.equal(matchTourPrice(hotel, multiple).min_price, 120510);
  assert.equal(matchTourPrice(hotel, { ...multiple, priceMin: 121000 }).min_price, 123453);
});
