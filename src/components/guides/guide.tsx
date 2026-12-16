import Link from 'next/link';
import { notFound } from 'next/navigation';
import { guides, type Guide } from '@/lib/travel-guides';
import { buildMetadata, getSiteUrl } from '@/lib/seo';
import { readThematicRows } from '@/lib/thematic-rows';
import { DESTINATION_OPTIONS } from '@/lib/destinations';
import { Offers, SelectTrip } from './actions';
import s from './guide.module.css';

type Kind = Guide['kind'];
const names = { destinations: 'Направления', collections: 'Подборки' };
const headings: Record<string, string> = {
  turkey: 'Отдых в Турции', egypt: 'Отдых в Египте', thailand: 'Отдых в Таиланде',
  'with-children': 'Отдых с детьми', 'short-trips': 'Куда поехать на 3–4 дня',
};
const covers: Record<string, string> = {
  turkey: 'turkey-coast', egypt: 'sharm', thailand: 'samui',
  'with-children': 'family-coast', 'short-trips': 'city-break',
};
const pathOf = (g: Guide) => '/' + g.kind + '/' + g.slug;
const url = (path: string) => new URL(path, getSiteUrl()).href;

function find(kind: Kind, slug: string) {
  return guides.find(g => g.kind === kind && g.slug === slug) ?? notFound();
}

export function metadata(kind: Kind, slug?: string) {
  if (!slug) return buildMetadata({ title: names[kind], path: '/' + kind,
    description: kind === 'destinations' ? 'Сравните курорты Египта, Турции и Таиланда по сезону, пляжам и дороге от аэропорта. Найдите тур или отель на свои даты.' : 'Как спланировать семейный отпуск или короткую поездку. Сравните варианты отдыха, выберите город и проверьте цены на свои даты.' });
  const g = find(kind, slug);
  const meta = buildMetadata({ title: g.title, description: g.description, path: pathOf(g) });
  const image = '/guides/' + covers[slug] + '.jpg';
  return { ...meta, openGraph: { ...meta.openGraph, images: [image] }, twitter: { ...meta.twitter, images: [image] } };
}

export function GuideLinks({ items = guides }: { items?: Guide[] }) {
  return <div className={s.links}>{items.map(g =>
    <Link key={g.slug} href={pathOf(g)}>{g.name}</Link>)}</div>;
}

export function GuideIndex({ kind }: { kind: Kind }) {
  const other = kind === 'destinations' ? 'collections' : 'destinations';
  return <main className={`shell ${s.page}`}>
    <nav className={s.crumb}><Link href="/">Главная</Link> / {names[kind]}</nav>
    <h1>{names[kind]}</h1>
    <div className={s.grid}>{guides.filter(g => g.kind === kind).map(g =>
      <Link key={g.slug} href={pathOf(g)} className={s.card}>
        <img src={'/guides/' + covers[g.slug] + '.jpg'} alt="" />
        <div><h2>{g.name}</h2><p>{g.description}</p></div>
      </Link>)}</div>
    <h2><Link href={'/' + other}>{names[other]}</Link></h2>
    <GuideLinks items={guides.filter(g => g.kind === other)} />
    <Credits />
  </main>;
}

function Credits() {
  return <p className={s.credits}>Фотографии и лицензии · <a href="/guides/credits.html">Турция</a> · <a href="/guides/credits-world.html">Египет, Таиланд и Россия</a></p>;
}

export function GuidePage({ kind, slug }: { kind: Kind; slug: string }) {
  const g = find(kind, slug);
  const destination = kind === 'destinations';
  const sections = [['places', destination ? 'Курорты' : 'Куда поехать'], ['offers', 'Туры и отели'], ['related', 'Ещё идеи'], ['tips', 'Советы']];
  const crumbs = [['Главная', '/'], [names[kind], '/' + kind], [g.name, pathOf(g)]];
  const schema = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, path], i) =>
        ({ '@type': 'ListItem', position: i + 1, name, item: url(path) })) },
      { '@type': 'WebPage', name: g.title, description: g.description, url: url(pathOf(g)), inLanguage: 'ru',
        image: url('/guides/' + covers[slug] + '.jpg'),
        mainEntity: { '@type': 'ItemList', itemListElement: g.places.map((p, i) =>
          ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'TouristDestination', name: p.name, description: p.body } })) } },
    ],
  };
  const row = destination && readThematicRows().find(r => r.enabled && r.search.toCountry === g.places[0].country &&
    r.search.adults === 2 && g.places.some(p => p.city === r.search.toCity));
  const resort = row && g.places.find(p => p.city === row.search.toCity);
  return <main className={`shell ${s.page}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
    <nav className={s.crumb} aria-label="Хлебные крошки"><Link href="/">Главная</Link> / <Link href={'/' + kind}>{names[kind]}</Link> / {g.name}</nav>
    <section className={s.hero}><div><h1>{headings[slug]}</h1><p>{g.intro}</p></div>
      <img src={'/guides/' + covers[slug] + '.jpg'} alt="" fetchPriority="high" /></section>
    <nav className={s.nav} aria-label="Разделы страницы">{sections.map(([id, name]) =>
      <a key={id} href={'#' + id}>{name}</a>)}</nav>
    <section id="places"><h2>{slug === 'egypt' ? 'Хургада или Шарм-эль-Шейх?' :
        slug === 'thailand' ? 'Пхукет или Паттайя?' :
        slug === 'short-trips' ? 'Три маршрута на выходные' :
        destination ? 'Где отдохнуть' : 'Курорты для семейного отдыха'}</h2>
      {slug === 'egypt' && <p>Для первых заплывов с ребёнком начните с песчаных лагун Хургады. Если главное — риф у отеля, сравните бухты Шарм-эль-Шейха и проверьте, можно ли зайти с берега без понтона.</p>}
      {slug === 'thailand' && <p>Для пляжа в пешей доступности выбирайте район Пхукета. Если важнее прогулки по городу и экскурсии, присмотритесь к Паттайе и заложите время на паром до Ко-Лана.</p>}
      <div className={s.grid}>{g.places.map(p => {
        const place = DESTINATION_OPTIONS.find(d => d.toCountry === p.country && d.toCity === p.city);
        return <article className={s.card} key={p.city}>
          {p.photo && <img src={'/guides/' + p.photo + '.jpg'} alt={p.name} loading="lazy" />}
          <div><h3>{p.name}</h3><p>{p.body}</p><p>{p.tip}</p>
            <SelectTrip country={p.country} city={p.city}>Найти поездку · {place?.labelShort ?? p.name}</SelectTrip>
          </div></article>;
      })}</div>
    </section>
    <section id="offers"><h2>Туры и отели на ваши даты</h2>
      <p>Для тура с перелётом проверьте город вылета. Если билеты уже есть, перейдите в «Отели». Добавьте всех гостей и укажите возраст каждого ребёнка на дату поездки.</p>
      <SelectTrip>Подобрать поездку</SelectTrip>
      {row && resort && <Offers key={row.id} row={row.id} label={resort.name + ' · туры из Москвы на двоих'} />}
    </section>
    {(slug === 'egypt' || slug === 'with-children') && (
      <Link className={s.action} href="/research/egypt">Хургада или Шарм-эль-Шейх? Сравнить цены для семьи</Link>
    )}
    <section id="related"><h2>Другие направления и подборки</h2><GuideLinks items={guides.filter(x => x.slug !== slug)} /></section>
    <section id="tips"><h2>Что учесть перед поездкой</h2>
      {g.faq.map(f => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    </section>
    <p className={s.credits}>Источники · {g.sources.map(x => <a key={x.url} href={x.url}>{x.label} </a>)}</p>
    <Credits />
  </main>;
}
