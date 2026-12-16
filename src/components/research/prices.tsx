'use client';
import { useEffect, useState } from 'react';
import {
  dateWindow,
  resorts,
  tourHref,
  ttl,
  type Snapshot,
  type Resort,
  type Offer,
} from '@/lib/egypt-search';
import { guideGoal } from '@/lib/guide-search';
import s from './research.module.css';

const meals = {
  AI: 'Всё включено',
  UAI: 'Ультра всё включено',
  HB: 'Завтрак и ужин',
  BB: 'Завтрак',
  FB: 'Полный пансион',
  RO: 'Без питания',
};
const money = (n: number) => n.toLocaleString('ru-RU') + ' ₽';

function ResortPrices({
  resort,
  rows,
  date,
  budget,
  meal,
}: {
  resort: Resort;
  rows?: Offer[];
  date: string;
  budget: number;
  meal: string;
}) {
  const [limit, setLimit] = useState(3);
  const list = rows
    ?.filter((r) => r.prices[meal] > 0 && r.prices[meal] <= budget)
    .sort((a, b) => a.prices[meal] - b.prices[meal]);
  return (
    <div className={s.resort}>
      <h3>{resort.name}</h3>
      <div className={s.rows}>
        {list?.length === 0 && (
          <p>Подходящих предложений в подборке нет. Попробуйте изменить питание, дату или бюджет.</p>
        )}
        {list?.slice(0, limit).map((r, i) => (
          <div className={s.row} key={r.name + i}>
            <span>{r.name}</span>
            <b>{money(r.prices[meal])}</b>
          </div>
        ))}
        {list && list.length > limit && (
          <button className={s.text} onClick={() => setLimit(limit + 6)}>
            Показать ещё ({list.length - limit})
          </button>
        )}
      </div>
      <a
        className={s.cta}
        href={tourHref(date, resort, budget, meal)}
        onClick={() => guideGoal('guide_search', location.pathname)}
      >
        Найти туры в {resort.destination}
      </a>
    </div>
  );
}

export function LivePrices() {
  const [range, setRange] = useState<ReturnType<typeof dateWindow>>();
  const [date, setDate] = useState('');
  const [budget, setBudget] = useState(180000);
  const [meal, setMeal] = useState('AI');
  const [data, setData] = useState<Snapshot>();
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const dates = dateWindow();
    setRange(dates);
    setDate(dates.initial);
  }, []);
  const valid = !!range && date >= range.min && date <= range.max;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let expired = false;
    async function load(force = false) {
      setState('loading');
      setData(undefined);
      try {
        const response = await fetch('/api/research/egypt?date=' + date + (force ? '&force=1' : ''), {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw Error();
        const snapshot: Snapshot = await response.json();
        if (controller.signal.aborted) return;
        const serverTime = Date.parse(response.headers.get('date') ?? '');
        const age = Math.max(0, (Number.isFinite(serverTime) ? serverTime : Date.now()) - snapshot.checked);
        setData(snapshot);
        setState('ready');
        timer = setTimeout(
          () => {
            if (document.hidden) {
              expired = true;
              setData(undefined);
              setState('loading');
            } else void load();
          },
          Math.max(1000, ttl - age),
        );
      } catch {
        if (!controller.signal.aborted) setState('failed');
      }
    }
    function resume() {
      if (expired && !document.hidden) {
        expired = false;
        void load();
      }
    }
    document.addEventListener('visibilitychange', resume);
    void load(refresh > 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [date, valid, refresh]);
  const current = data?.date === date ? data : undefined;
  return (
    <section id="live" className={s.live}>
      <div className={s.row}>
        <h2>Сколько стоит отдых сейчас</h2>
        <button
          className={s.text}
          disabled={!valid || state === 'loading'}
          onClick={() => setRefresh((r) => r + 1)}
        >
          Обновить цены
        </button>
      </div>
      <p>Из Москвы · 7 ночей · 2 взрослых и ребёнок 8 лет</p>
      <div className={s.controls}>
        <label>
          Дата вылета
          <input
            type="date"
            min={range?.min}
            max={range?.max}
            value={date}
            onChange={(e) => {
              setRefresh(0);
              setDate(e.target.value);
            }}
          />
        </label>
        <label>
          Питание
          <select value={meal} onChange={(e) => setMeal(e.target.value)}>
            {Object.entries(meals).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div>
          <div className={s.row}>
            <label htmlFor="budget">Бюджет на троих</label>
            <output htmlFor="budget">{money(budget)}</output>
          </div>
          <input
            id="budget"
            type="range"
            min="110000"
            max="350000"
            step="5000"
            value={budget}
            onChange={(e) => setBudget(+e.target.value)}
          />
        </div>
      </div>
      <small role="status">
        {range && !valid
          ? 'Выберите дату в ближайшие 180 дней.'
          : state === 'failed'
            ? 'Не удалось проверить цены. Повторите попытку или откройте поиск туров.'
            : current
              ? 'Проверено ' +
                new Date(current.checked).toLocaleString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Europe/Moscow',
                }) +
                ' мск · Цены за весь тур на троих'
              : 'Ищем туры на ваши даты. Это может занять до минуты.'}
      </small>
      {valid && (
        <div className={s.two}>
          {resorts.map((resort, i) => (
            <ResortPrices
              key={[resort.city, date, meal, budget].join('-')}
              {...{ date, resort, budget, meal }}
              rows={current?.rows[i]}
            />
          ))}
        </div>
      )}
      <small>
        В поиске сохранятся даты, состав семьи, питание и бюджет на весь тур. Цены могут измениться.
      </small>
    </section>
  );
}
