import countries from '../data/kuda.json';

export type Choice = {
  label: string;
  detail: string;
  kind: 'Страна' | 'Город' | 'Курорт' | 'Направление' | 'Отель';
  toCountry: string;
  toCity?: string;
  hotelId?: string;
};

const aliases: Record<string, string[]> = {
  Таиланд: ['тайланд', 'тай'],
  ОАЭ: ['эмираты', 'uae', 'арабские эмираты'],
  'Санкт-Петербург': ['спб', 'питер', 'saint petersburg'],
  Анталья: ['анталия'],
  Дубай: ['дубаи'],
  Аланья: ['алания'],
  Беларусь: ['белоруссия'],
  'Шарм-эль-Шейх': ['шарм эль шейх', 'шарм эль шейх египет', 'шармельшейх'],
  Москва: ['мск'],
  Паттайя: ['паттая'],
  Пхукет: ['пукет'],
};
export const parents: Record<string, string> = {
  Адлер: 'Сочи',
  Лазаревское: 'Сочи',
  Сириус: 'Сочи',
  'Красная Поляна': 'Сочи',
  'Имеретинский курорт': 'Сочи',
  'Патонг Бич': 'Пхукет',
  'Ката Бич': 'Пхукет',
  'Карон Бич': 'Пхукет',
  Бельдиби: 'Кемер',
  Текирова: 'Кемер',
};
const cities = new Set(
  'Москва|Санкт-Петербург|Казань|Сочи|Минск|Стамбул|Анталья|Дубай|Тбилиси|Ереван|Баку|Бангкок|Пекин|Шанхай|Калининград|Токио|Новосибирск|Екатеринбург|Краснодар|Самара|Париж|Рим|Ташкент|Севастополь|Владивосток|Астана|Алматы|Псков|Нижний Новгород|Ярославль|Иркутск|Волгоград|Суздаль'.split(
    '|',
  ),
);
const resorts = new Set(
  'Пхукет|Бали|Кемер|Белек|Сиде|Аланья|Бодрум|Мармарис|Хургада|Шарм-эль-Шейх|Гагра|Пицунда|Адлер|Лазаревское|Красная Поляна|Паттайя|Нячанг|Анапа|Геленджик|Текирова|Бельдиби|Фукуок|Сириус|Ялта|Кисловодск|Ессентуки|Дахаб|Эль-Гуна|Макади Бэй|Кушадасы|Фетхие'.split(
    '|',
  ),
);
const featured = ['Турция', 'Египет', 'Россия', 'Таиланд', 'ОАЭ', 'Абхазия', 'Беларусь', 'Мальдивы'];
const top = [
  ...featured,
  'Сочи',
  'Кемер',
  'Анталья',
  'Белек',
  'Стамбул',
  'Сиде',
  'Аланья',
  'Адлер',
  'Лазаревское',
  'Красная Поляна',
  'Москва',
  'Санкт-Петербург',
  'Казань',
  'Хургада',
  'Шарм-эль-Шейх',
  'Пхукет',
  'Паттайя',
  'Дубай',
  'Минск',
  'Гагра',
];
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim();
export function layout(s: string) {
  const latin = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
  const ru = 'йцукенгшщзхъфывапролджэячсмитьбю';
  return s
    .toLowerCase()
    .replace(/[a-zа-я.,;'\[\]]/g, (c) => ru[latin.indexOf(c)] ?? latin[ru.indexOf(c)] ?? c);
}

const index = countries.flatMap((c) => {
  const country = { label: c.ru, kind: 'Страна', detail: 'Все направления', toCountry: c.iso } as Choice;
  const keys = (ru: string, en: string) => [ru, en, ...(aliases[ru] ?? [])].map(normalize);
  const names = keys(c.ru, c.en);
  return [
    { choice: country, names, context: [] as string[] },
    ...c.places.map((p) => {
      const ru = p.ru.replace(/^о\. /, '');
      const parent = parents[ru];
      const kind = cities.has(ru)
        ? 'Город'
        : resorts.has(ru) || /курорт| Бич/.test(ru)
          ? 'Курорт'
          : 'Направление';
      const choice: Choice = {
        label: ru,
        kind,
        detail: [parent, c.ru].filter(Boolean).join(', '),
        toCountry: c.iso,
        toCity: p.en,
      };
      return { choice, names: keys(ru, p.en), context: parent ? [normalize(parent), ...names] : names };
    }),
  ];
});
export const popular = featured.flatMap((name) =>
  index.filter((x) => x.choice.kind === 'Страна' && x.choice.label === name).map((x) => x.choice),
);
export const keyFor = (v: Choice) => [v.toCountry, v.toCity, v.hotelId].join(':');
export function restore(v?: Partial<Choice>): Choice | null {
  if (!v?.toCountry) return null;
  if (v.hotelId)
    return {
      toCountry: v.toCountry,
      hotelId: v.hotelId,
      kind: 'Отель',
      label: v.label || 'Отель №' + v.hotelId,
      detail: countries.find((c) => c.iso === v.toCountry)?.ru ?? v.toCountry,
    };
  const match = index.find((x) => x.choice.toCountry === v.toCountry && x.choice.toCity === v.toCity);
  if (match) return match.choice;
  if (!v.toCity) return null;
  // Old guide links can differ from the catalogue in hyphens or capitalization.
  const key = normalize(v.toCity);
  const legacy = index.find(({ choice }) =>
    choice.toCountry === v.toCountry && choice.toCity && normalize(choice.toCity) === key);
  if (legacy) return { ...legacy.choice, toCity: v.toCity };
  return {
    label: v.toCity,
    toCity: v.toCity,
    toCountry: v.toCountry,
    detail: v.toCountry,
    kind: 'Направление',
  };
}

function near(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    );
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

export function places(raw: string) {
  const q = normalize(raw);
  if (!q) return [];
  const alt = normalize(layout(raw));
  const result: { choice: Choice; score: number }[] = [];
  for (const { choice, names, context } of index) {
    let score = names.includes(q)
      ? 0
      : names.some((n) => n.startsWith(q))
        ? 1
        : q.length >= 2 && names.some((n) => n.includes(' ' + q))
          ? 2
          : q.length >= 2 && alt && names.some((n) => n.startsWith(alt))
            ? 3
            : context.some((n) => n.startsWith(q))
              ? 4
              : q.includes(' ') &&
                  q
                    .split(' ')
                    .every((w) => [...names, ...context].some((n) => n.startsWith(w) || n.includes(' ' + w)))
                ? 5
                : names.some((n) => near(q, n))
                  ? 6
                  : 9;
    if (score === 9) continue;
    const pos = top.indexOf(choice.label);
    // Keep the main resorts next to their country on broad queries like «тур».
    if (score === 4 && q.length >= 2 && pos >= 0) score = 1;
    score = score * 1000 + (choice.kind === 'Страна' ? 0 : 100) + (pos < 0 ? 90 : pos);
    result.push({ choice, score });
  }
  return result.sort((a, b) => a.score - b.score).map((x) => x.choice);
}
