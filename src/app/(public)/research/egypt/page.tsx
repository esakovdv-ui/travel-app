import Link from 'next/link';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildMetadata, getSiteUrl } from '@/lib/seo';
import { Archive, Chart } from '@/components/research/charts';
import { LivePrices } from '@/components/research/prices';
import s from '@/components/research/research.module.css';

const path = '/research/egypt';
const title = 'Хургада или Шарм-эль-Шейх? Где дешевле с ребёнком в январе';
const description =
  'Сравнили цены на неделю отдыха с ребёнком в 119 отелях Египта с вылетом из Москвы 30 января 2027 года. Проверьте стоимость тура на свои даты.';
const image = '/guides/hurghada.jpg';
const base = buildMetadata({ path, title, description });
export const metadata = {
  ...base,
  openGraph: { ...base.openGraph, type: 'article', publishedTime: '2026-12-16', images: [image] },
  twitter: { ...base.twitter, images: [image] },
};
const schema = {
  '@context': 'https://schema.org',
  '@type': 'Article',
  mainEntityOfPage: new URL(path, getSiteUrl()).href,
  headline: title,
  description,
  image: new URL(image, getSiteUrl()).href,
  datePublished: '2026-12-16',
  author: { '@type': 'Organization', name: 'Мои путешествия', url: getSiteUrl().href },
};

export default async function EgyptStudy() {
  const csv = await readFile(join(process.cwd(), 'public/research/egypt-2026-12-16.csv'), 'utf8');
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line): [string, string, number, number] => {
      const [city, name, x, y] = line.split(';');
      return [city, name.split(' (Ex')[0], Number(x), Number(y)];
    });
  return (
    <main className={`shell ${s.page}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <nav className={s.crumb} aria-label="Хлебные крошки">
        <Link href="/">Главная</Link> / <Link href="/research">Исследования</Link> / Египет
      </nav>
      <article>
        <div className={s.cover}>
          <img src="/guides/hurghada.jpg" alt="Хургада с высоты, побережье Красного моря" />
          <span>Мои путешествия　·　16 декабря 2026</span>
          <h1>Хургада или Шарм‑эль‑Шейх? Где дешевле с ребёнком в январе</h1>
        </div>
        <div className={s.intro}>
          <div>
            <h2>На троих дешевле вышло в Хургаде</h2>
            <p>
              При бюджете 150 000 ₽ на троих в Хургаде подошли 38 из 68 отелей. В Шарм-эль-Шейхе — 6 из 51.
            </p>
            <p>
              Мы сравнили неделю «всё включено» для двух взрослых и ребёнка 8 лет с вылетом из Москвы
              30 января 2027 года.
            </p>
            <small>Разница между медианами цен на троих — 26 091 ₽.</small>
          </div>
          <Chart />
        </div>
        <LivePrices />
        <section className={s.story}>
          <h2>Песчаный берег или риф?</h2>
          <p>
            Если ребёнок любит играть у кромки воды, проверьте, где начинается глубина и что остаётся от
            мелководья в отлив. Если хочет рассматривать рыб с маской, узнайте, как добраться до рифа и есть
            ли спуск с пирса. Даже на одном курорте ответы зависят от отеля.
          </p>
          <div className={s.offers}>
            <div>
              <img src="/guides/hurghada.jpg" alt="Береговая линия Хургады" />
              <small>Хургада · фото курорта</small>
              <h3>Long Beach Resort Hurghada</h3>
              <p>
                У отеля есть лагуна и детский аквапарк Water Do. Если рассчитываете на горки в январе, заранее
                спросите, работает ли подогрев именно в детской зоне.
              </p>
            </div>
            <div>
              <img src="/guides/sharm.jpg" alt="Бухта Наама-Бей в Шарм-эль-Шейхе" />
              <small>Шарм-эль-Шейх · фото курорта</small>
              <h3>Charmillion Sea Life Resort</h3>
              <p>
                Отель указывает пирс длиной 147 м у соседнего Charmillion Club. Он проходит над кораллами. Для
                игр у берега отдельно уточните, где можно заходить в воду с пляжа.
              </p>
            </div>
          </div>
        </section>
        <section className={s.story}>
          <h2>Что ещё важно для поездки с ребёнком</h2>
          <details>
            <summary>Можно ли найти в Шарме тур дешевле, чем в Хургаде?</summary>
            <p>
              Да. Самая низкая цена на троих в Шарме составила 135 138 ₽. Это меньше медианы по Хургаде —
              146 065 ₽. Если важна конкретная бухта, посмотрите оба курорта при одном бюджете.
            </p>
          </details>
          <details>
            <summary>Сколько добавится к цене тура на двоих?</summary>
            <p>
              В Хургаде медианная разница в одном отеле составила 31 398 ₽, в Шарме — 38 535 ₽. При добавлении
              ребёнка могут измениться номер и рейс. Отдельный тариф на ребёнка по таким ценам определить
              нельзя.
            </p>
          </details>
          <details>
            <summary>Что спросить у отеля перед вылетом в январе?</summary>
            <p>
              Попросите назвать бассейны, которые планируют подогревать в ваши даты, и уточните возрастные
              ограничения на горках. Проверьте, где будет спать ребёнок и включена ли дополнительная кровать в
              выбранный тариф.
            </p>
          </details>
        </section>
        <section className={s.story}>
          <h2>Данные исследования</h2>
          <Archive rows={rows} />
          <details id="method">
            <summary>Как мы сравнивали цены</summary>
            <ol>
              <li>
                16 декабря 2026 года в 15:41 мск получили четыре выдачи Level.Travel в поиске «Моих
                путешествий». Для каждого курорта проверили два состава гостей на один вылет.
              </li>
              <li>
                Оставили отели с метками «Хургада», «Хургада (город)» и «Шарм-эль-Шейх». Соседние курорты и
                отдельно отмеченные бухты исключили. Проверили дату, семь ночей и минимальную цену с питанием
                «всё включено». Убрали варианты с ненулевой отдельной надбавкой.
              </li>
              <li>
                Сопоставили идентификатор и название отеля, город, код пакета и категорию отмены. Каждый отель
                вошёл в расчёт один раз.
              </li>
              <li>
                Медианы цен, разниц в рублях и процентов считали отдельно до округления. Для процентов делили
                разницу в каждом отеле на его цену для двоих. Поэтому вычитание значений на графике может дать
                другую сумму.
              </li>
            </ol>
            <p>
              Выборка охватывает один вылет и одного поставщика. Состав услуг, номера, рейсы, багаж и полные
              условия отмены не удалось сверить. Цены к моменту бронирования могут измениться.
            </p>
          </details>
          <details>
            <summary>Источники и фотографии</summary>
            <p>
              Цены — поиск Motrip по данным Level.Travel. Описание пляжей и удобств —{' '}
              <a href="https://www.hurghada-longbeach.com/">Long Beach Resort</a> и{' '}
              <a href="https://www.charmillionresorts.com/en/charmillion-sea-life-resort/experiences/underwater-adventures">
                Charmillion Sea Life
              </a>
              .
            </p>
            <span>
              Фото　<a href="https://commons.wikimedia.org/wiki/File:Hurghada_corniche.jpg">Michael Botros</a>{' '}
              · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>　
              <a href="https://commons.wikimedia.org/wiki/File:Sharm_El_Sheikh._Naama_Bay..jpg">
                Svetlana Grechkina
              </a>{' '}
              · <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>
            </span>
          </details>
          <p>
            <Link href="/destinations/egypt">Курорты Египта</Link> ·{' '}
            <Link href="/collections/with-children">Отдых с детьми</Link> ·{' '}
            <Link href="/research">Все исследования</Link>
          </p>
        </section>
      </article>
    </main>
  );
}
