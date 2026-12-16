'use client';
import { useState } from 'react';
import Link from 'next/link';
import s from './research.module.css';
const rub = (x: number) => x.toLocaleString('ru-RU') + ' ₽';
export function Chart() {
  const [family, setFamily] = useState(true);
  return (
    <div className={s.chart}>
      <h3>Цены на 16 декабря 2026</h3>
      <div className={s.switch}>
        <button aria-pressed={!family} onClick={() => setFamily(false)}>
          Двое взрослых
        </button>
        <button aria-pressed={family} onClick={() => setFamily(true)}>
          С ребёнком
        </button>
      </div>
      <div aria-live="polite">
        {(family ? [146065, 172156] : [113954, 133622]).map((price, i) => (
          <div key={i}>
            <div className={s.row}>
              {i ? 'Шарм-эль-Шейх' : 'Хургада'}
              <b>{rub(price)}</b>
            </div>
            <div className={s.bar} style={{ width: price / 1800 + '%' }} />
          </div>
        ))}
      </div>
      <small>Медиана минимальных цен за весь тур на 7 ночей</small>
    </div>
  );
}

export function Archive({ rows }: { rows: [string, string, number, number][] }) {
  const [query, setQuery] = useState(''),
    [city, setCity] = useState(''),
    [limit, setLimit] = useState(6);
  const list = rows.filter(
    ([c, n]) => (!city || city === c) && n.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <details>
      <summary>Цены по всем 119 отелям</summary>
      <p>Минимальные цены за тур 16 декабря 2026 года.</p>
      <div className={s.tools}>
        <input
          type="search"
          aria-label="Название отеля"
          placeholder="Найти отель"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(6);
          }}
        />
        <select
          aria-label="Курорт"
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            setLimit(6);
          }}
        >
          <option value="">Оба курорта</option>
          <option>Хургада</option>
          <option>Шарм-эль-Шейх</option>
        </select>
        <a href="/research/egypt-2026-12-16.csv" download>
          Скачать таблицу (CSV)
        </a>
      </div>
      <div className={s.table}>
        <table>
          <thead>
            <tr>
              <th>Отель</th>
              <th>На двоих</th>
              <th>С ребёнком</th>
              <th>Разница</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map(([place, name, x, y]) => (
              <tr key={place + name}>
                <td>
                  {name}
                  <small>{place}</small>
                </td>
                <td data-label="На двоих">{rub(x)}</td>
                <td data-label="С ребёнком">{rub(y)}</td>
                <td data-label="Разница">+{rub(y - x)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={s.row}>
          <small role="status">
            {list.length
              ? 'Показано ' + Math.min(limit, list.length) + ' из ' + list.length
              : 'Отель не найден'}
          </small>
          {list.length > limit && (
            <button className={s.text} onClick={() => setLimit(limit + 12)}>
              Показать ещё
            </button>
          )}
        </div>
      </div>
    </details>
  );
}
export function ResearchIndex() {
  const [tab, setTab] = useState(0);
  return (
    <>
      <div className={s.tabs}>
        {['Все материалы', 'Цены на туры', 'Что ищут'].map((name, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {name}
          </button>
        ))}
      </div>
      <section className={s.lead} hidden={tab === 2}>
        <div className={s.copy}>
          <small>Цены на туры · 16 декабря 2026</small>
          <h2>
            <Link href="/research/egypt">Сколько стоит неделя в Египте с ребёнком?</Link>
          </h2>
          <p>
            Сравнили туры на двоих и на семью с ребёнком 8 лет в 119 отелях. Вылет из Москвы 30 января 2027
            года, «всё включено».
          </p>
          <Link href="/research/egypt" className={s.cta}>
            Читать исследование
          </Link>
        </div>
        <Chart />
      </section>
      <section hidden={tab === 1} className={s.demand}>
        <h2>Что ищут в Яндексе</h2>
        <div className={s.two}>
          <details>
            <summary>
              <img src="/guides/phuket.jpg" alt="Остров Ко-Хе рядом с Пхукетом" />
              <span>
                <small>Таиланд · 16 декабря 2026</small>Пхукет или Паттайя? Как часто сравнивают два курорта
              </span>
            </summary>
            <p>
              За 30 дней сочетание «Пхукет или Паттайя» встретилось в 4 576 запросах, «Хургада или
              Шарм-эль-Шейх» — в 4 874.
            </p>
            <Link href="/destinations/thailand">Сравнить курорты Таиланда</Link>
          </details>
          <details>
            <summary>
              <img src="/guides/sharm.jpg" alt="Наама-Бей" />
              <span>
                <small>Египет · 16 декабря 2026</small>Туры в Египет из Москвы. Что уточняют в поиске?
              </span>
            </summary>
            <p>
              Из 130 236 запросов со словами «туры в Египет» в 17 631 было уточнение «из Москвы». Это около
              13,5%.
            </p>
            <Link href="/destinations/egypt">Выбрать курорт в Египте</Link>
          </details>
        </div>
        <p>
          <small>
            <a href="https://wordstat.yandex.ru/?pageType=top-queries&regions=225">Яндекс Вордстат</a> ·
            Россия, все устройства, 14 ноября — 13 декабря 2026 года. Запросы могут пересекаться. По ним
            нельзя судить о числе бронирований.
          </small>
        </p>
      </section>
    </>
  );
}
