import { useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { CaretDown, CaretUp, Check, MapTrifold, Scales, X } from '@phosphor-icons/react';
import type { Offer } from './putesha-inline';
import s from './hotels.module.css';

const HotelMap = dynamic(() => import('./results-map'), {
  ssr: false,
  loading: () => <p>Открываю карту…</p>,
});
import { comparisonQuestion, money, meals } from './comparison';
function source(o: Offer) {
  try {
    return new URL(o.url || '').searchParams.get('request_id');
  } catch {
    return null;
  }
}

export function HotelResults({
  offers,
  detail,
  compare,
  disabled,
}: {
  offers: Offer[];
  detail: (o: Offer) => ReactNode;
  compare?: (q: string) => void;
  disabled: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [choosing, choose] = useState(false);
  const [picked, pick] = useState<number[]>([]);
  const [expanded, expand] = useState<number>();
  const [map, showMap] = useState(false);
  const [current, select] = useState(0);
  const [points, setPoints] = useState<Record<number, [number, number]>>({});
  const [loading, load] = useState(false);
  const [failed, fail] = useState(false);
  const possible = offers.some((o) => (o.lat != null && o.long != null) || (o.id && source(o)));
  const openMap = async () => {
    expand(undefined);
    showMap(true);
    modal.current?.showModal();
    if (loading || (Object.keys(points).length && !failed)) return;
    load(true);
    fail(false);
    const found: typeof points = {};
    const groups = new Map<string, number[]>();
    offers.forEach((o, i) => {
      if (
        o.lat != null &&
        o.long != null &&
        Math.abs(o.lat) <= 85 &&
        Math.abs(o.long) <= 180 &&
        (o.lat || o.long)
      ) {
        found[i] = [o.lat, o.long];
        return;
      }
      const id = source(o);
      if (id && o.id) groups.set(id, [...(groups.get(id) || []), i]);
    });
    await Promise.all(
      [...groups].map(async ([requestId, indexes]) => {
        try {
          const res = await fetch('/api/hotel-points', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requestId, ids: indexes.map((i) => offers[i].id) }),
            signal: AbortSignal.timeout(15000),
          });
          if (!res.ok) throw Error();
          const data = await res.json();
          for (const p of data.points)
            for (const i of indexes) if (String(offers[i].id) === p.id) found[i] = [p.lat, p.long];
        } catch {
          fail(true);
        }
      }),
    );
    setPoints(found);
    select(found[current] ? current : Number(Object.keys(found)[0] || 0));
    load(false);
  };
  const submit = () => {
    modal.current?.close();
    pick([]);
    choose(false);
    compare?.(comparisonQuestion(offers, picked));
  };
  const actions = (inMap = false) => (
    <div className={s.tools}>
      {inMap ? (
        <button onClick={() => modal.current?.close()}>К списку</button>
      ) : (
        possible && (
          <button onClick={openMap}>
            <MapTrifold size={18} />
            Карта
          </button>
        )
      )}
      {compare && offers.length > 1 && (
        <>
          {choosing && (
            <button
              aria-label="Отменить выбор"
              onClick={() => {
                choose(false);
                pick([]);
              }}
            >
              <X size={16} />
            </button>
          )}
          <button
            className={picked.length >= 2 ? s.go : ''}
            disabled={disabled || (choosing && picked.length < 2)}
            onClick={() => {
              expand(undefined);
              if (choosing) submit();
              else choose(true);
            }}
          >
            {!choosing && <Scales size={18} />}
            {choosing
              ? picked.length >= 2
                ? 'Сравнить · ' + picked.length
                : picked.length
                  ? 'Ещё один'
                  : 'Выберите 2–3'
              : 'Сравнить'}
          </button>
        </>
      )}
    </div>
  );
  const card = (i: number, inMap = false) => {
    const o = offers[i],
      checked = picked.includes(i);
    const toggle = () =>
      pick(checked ? picked.filter((x) => x !== i) : picked.length < 3 ? [...picked, i] : picked);
    return (
      <div key={i} className={s.row} data-selected={checked}>
        <button
          className={s.item}
          style={choosing ? undefined : { gridColumn: '1/-1', gridRow: 1, paddingRight: 28 }}
          aria-expanded={expanded === i}
          onClick={() => {
            if (choosing) {
              toggle();
              return;
            }
            select(i);
            expand(expanded === i ? undefined : i);
          }}
        >
          <span className={s.photo}>
            {o.name[0]}
            {o.image?.startsWith('https://') && (
              <img
                alt=""
                src={o.image}
                referrerPolicy="no-referrer"
                onError={(e) => (e.currentTarget.hidden = true)}
              />
            )}
          </span>
          <span className={s.info}>
            <strong>{o.name}</strong>
            <small>
              {!!o.rating && <em>{String(o.rating).replace('.', ',')} </em>}
              {[o.stars && o.stars + '★', o.city, o.meal && (meals[o.meal] || o.meal)]
                .filter(Boolean)
                .join(' · ')}
            </small>
            <b>{money(o)}</b>
            {!common && <small>{conditions(o)}</small>}
          </span>
        </button>
        {choosing && compare && (
          <button
            className={s.tick}
            aria-label={'Сравнить ' + o.name}
            aria-pressed={checked}
            disabled={!checked && picked.length >= 3}
            onClick={toggle}
          >
            <span>{checked && <Check size={15} weight="bold" />}</span>
          </button>
        )}
        {!choosing && (
          <span className={s.arrow} aria-hidden="true">
            {expanded === i ? <CaretUp size={18} /> : <CaretDown size={18} />}
          </span>
        )}
        {expanded === i && (!map || inMap) && <div className={s.details}>{detail(o)}</div>}
      </div>
    );
  };
  function conditions(o: Offer) {
    return [
      o.date && o.date.split('-').reverse().join('.'),
      o.nights && o.nights + ' ноч.',
      o.travelers?.adults && o.travelers.adults + ' взр.',
      o.travelers?.kidsAges?.length && o.travelers.kidsAges.length + ' дет.',
      o.searchType === 'package' ? 'Тур' : 'Проживание',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const common = offers.every((o) => conditions(o) === conditions(offers[0]));
  const indices = Object.keys(points).map(Number);
  return (
    <section className={s.results}>
      <div className={choosing ? s.bottom : undefined}>{actions()}</div>
      {common && <div className={s.note}>{conditions(offers[0])}</div>}
      {offers.map((_, i) => card(i))}
      <div className={s.note}>Цены и наличие на момент ответа</div>

      <dialog
        ref={modal}
        aria-label="Отели на карте"
        className={s.dialog}
        onClose={() => {
          showMap(false);
          expand(undefined);
        }}
      >
        {map && (
          <div className={s.sheet}>
            <header>
              <strong>
                На карте · {indices.length} из {offers.length}
              </strong>
              <button aria-label="Закрыть карту" onClick={() => modal.current?.close()}>
                <X size={21} />
              </button>
            </header>
            {loading ? (
              <p role="status">Нахожу отели на карте…</p>
            ) : indices.length ? (
              <HotelMap
                offers={offers}
                points={points}
                current={current}
                select={(i) => {
                  select(i);
                  expand(undefined);
                }}
                render={(i) => card(i, true)}
              />
            ) : (
              <div className={s.empty}>
                <p>
                  {failed
                    ? 'Не удалось загрузить координаты.'
                    : 'В этой подборке нет доступных координат. Обновите поиск.'}
                </p>
                <button onClick={openMap}>Повторить</button>
              </div>
            )}
            {actions(true)}
          </div>
        )}
      </dialog>
    </section>
  );
}
