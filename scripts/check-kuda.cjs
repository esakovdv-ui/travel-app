// Run with node --test scripts/check-kuda.cjs. No network or API key needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const filename = require.resolve('../src/lib/kuda.ts');
const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
});
const api = {};
require('node:vm').compileFunction(outputText, ['require', 'exports'], { filename })(
  require('node:module').createRequire(filename),
  api,
);
test('country selection never infers a city', () => {
  for (const country of require('../src/data/kuda.json')) {
    const item = api.restore({ toCountry: country.iso });
    assert.equal(item.label, country.ru);
    assert.equal(item.toCity, undefined);
  }
  assert.equal(api.restore(), null);
});
test('alternate spellings, layout, common destinations and typo', () => {
  for (const [q, label] of Object.entries({
    Анталия: 'Анталья',
    Антлаья: 'Анталья',
    'Кемер ': 'Кемер',
    'Шарм эль': 'Шарм-эль-Шейх',
    cjxb: 'Сочи',
    Абхазия: 'Абхазия',
    Беларусь: 'Беларусь',
    СПб: 'Санкт-Петербург',
    тайланд: 'Таиланд',
    Dubai: 'Дубай',
    Эмираты: 'ОАЭ',
    Аланья: 'Аланья',
  }))
    assert.equal(api.places(q)[0]?.label, label, q);
  assert.deepEqual(
    api
      .places('тур')
      .slice(0, 4)
      .map((x) => x.label),
    ['Турция', 'Кемер', 'Анталья', 'Белек'],
  );
});
test('stable keys and restored hotel ID', () => {
  const hotel = api.restore({ toCountry: 'TR', hotelId: '42809', label: 'Rixos Premium Belek Hotel' });
  assert.equal(hotel.hotelId, '42809');
  assert.equal(hotel.kind, 'Отель');
  assert.notEqual(api.keyFor(hotel), api.keyFor(api.places('Белек')[0]));
});
test('restore the resort from an Egypt guide without changing the search key', () => {
  const sharm = api.restore({ toCountry: 'EG', toCity: 'Sharm el-Sheikh' });
  assert.match(sharm.label, /^Шарм/);
  assert.equal(sharm.toCity, 'Sharm el-Sheikh');
});
