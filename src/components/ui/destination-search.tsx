'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { GlobeIcon, BuildingsIcon, MapPinIcon, BedIcon, UmbrellaIcon } from '@/components/icons';
import { keyFor, places, popular, type Choice } from '@/lib/kuda';
import { SearchPlanet } from './search-planet';
import styles from './destination-search.module.css';

interface Props {
  value: Choice | null;
  onChange: (v: Choice | null) => void;
  onSelect: () => void;
}
const icons = {
  Страна: GlobeIcon,
  Город: BuildingsIcon,
  Курорт: UmbrellaIcon,
  Направление: MapPinIcon,
  Отель: BedIcon,
};
const storageKey = 'motrip.recent.v1';
function readRecent(): Choice[] {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return rows
      .filter(
        (x: Choice) =>
          x &&
          Object.hasOwn(icons, x.kind) &&
          typeof x.label === 'string' &&
          typeof x.detail === 'string' &&
          typeof x.toCountry === 'string',
      )
      .slice(0, 3);
  } catch {
    return [];
  }
}

export function DestinationSearch({ value, onChange, onSelect }: Props) {
  const [query, setQuery] = useState(value?.label ?? '');
  const [recent, setRecent] = useState<Choice[]>([]);
  const [remote, setRemote] = useState<{ q: string; hotels: Choice[]; partial?: boolean; retry?: boolean; error?: boolean }>();
  const [active, setActive] = useState(-1);
  const [limit, setLimit] = useState(8);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const q = query.trim();
  const local = useMemo(() => places(q), [q]);
  useEffect(() => {
    setRecent(readRecent());
    const field = input.current;
    if (field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    const dropdown = list.current;
    if (!viewport || !dropdown) return;

    const fitSuggestions = () => {
      // The software keyboard shrinks the visual viewport, not necessarily dvh.
      const bottom = viewport.offsetTop + viewport.height;
      const available = bottom - dropdown.getBoundingClientRect().top;
      dropdown.style.setProperty('--available-height', `${Math.max(0, available)}px`);
    };
    const observer = new ResizeObserver(() => {
      dropdown.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    });
    observer.observe(dropdown);
    fitSuggestions();
    viewport.addEventListener('resize', fitSuggestions);
    viewport.addEventListener('scroll', fitSuggestions);
    window.addEventListener('scroll', fitSuggestions);
    return () => {
      observer.disconnect();
      viewport.removeEventListener('resize', fitSuggestions);
      viewport.removeEventListener('scroll', fitSuggestions);
      window.removeEventListener('scroll', fitSuggestions);
    };
  }, []);
  useEffect(() => {
    if (q && q.length < 3) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function lookup(attempt: number) {
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('/api/destinations?q=' + encodeURIComponent(q), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        const retry = data.partial && q.length >= 3 && attempt < 2;
        setRemote({ ...data, q, retry });
        if (retry) timer = setTimeout(() => lookup(attempt + 1), 3200);
      } catch {
        if (!disposed) setRemote({ q, hotels: [], error: true });
      } finally {
        clearTimeout(timeout);
      }
    }
    let disposed = false;
    timer = setTimeout(() => lookup(0), q ? 220 : 0);
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const result = remote?.q === q ? remote : undefined;
  const hotels = result?.hotels ?? [];
  const waiting = q.length >= 3 && !result;
  const split = local[0]?.kind === 'Страна' ? 8 : 5;
  const suggestions = q
    ? [...local.slice(0, split), ...hotels.slice(0, 3), ...local.slice(split), ...hotels.slice(3)]
    : [...recent, ...popular.filter((x) => !recent.some((r) => keyFor(r) === keyFor(x)))];
  const visible = suggestions.slice(0, limit);
  const selected = visible[active];
  const loading = (waiting && !visible.length) || result?.retry;
  function choose(d: Choice) {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify([d, ...recent.filter((x) => keyFor(x) !== keyFor(d))].slice(0, 3)),
      );
    } catch {}
    onChange(d);
    onSelect();
  }
  function change(text: string) {
    setQuery(text);
    setActive(-1);
    setLimit(8);
    if (list.current) list.current.scrollTop = 0;
    if (value) onChange(null);
  }
  return (
    <div className={styles.wrap} onClick={(e) => e.stopPropagation()}>
      <input
        ref={input}
        className={styles.input}
        autoComplete="off"
        maxLength={80}
        placeholder="Страна, курорт, город или отель"
        role="combobox"
        aria-label="Куда"
        aria-expanded="true"
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={selected ? id + active : undefined}
        value={query}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            const item = selected ?? value ?? (q ? visible[0] : undefined);
            if (item) choose(item);
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!visible.length) return;
            const next =
              e.key === 'ArrowDown'
                ? (active + 1) % visible.length
                : active <= 0
                  ? visible.length - 1
                  : active - 1;
            setActive(next);
            document.getElementById(id + next)?.scrollIntoView({ block: 'nearest' });
          }
        }}
      />
      {(value || query) && (
        <button
          type="button"
          className={styles.clearBtn}
          aria-label="Очистить направление"
          onClick={() => {
            change('');
            input.current?.focus();
          }}
        >
          ×
        </button>
      )}
      <div className={styles.dropdown} ref={list}>
        <div role="listbox" id={id} aria-label="Направления и отели">
          {visible.map((d, i) => {
            const Icon = icons[d.kind];
            const title =
              !q && i === recent.length ? 'Популярные направления' : !q && i === 0 ? 'Недавно искали' : '';
            return (
              <div key={keyFor(d)} role="presentation">
                {title && <p className={styles.groupLabel}>{title}</p>}
                <button
                  type="button"
                  tabIndex={-1}
                  role="option"
                  aria-selected={i === active}
                  id={id + i}
                  className={styles.option}
                  onClick={() => choose(d)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>
                    <strong>{d.label}</strong>
                    <small>
                      {d.kind} · {d.detail}
                    </small>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        {suggestions.length > limit && (
          <button className={styles.more} type="button" onClick={() => setLimit((n) => n + 8)}>
            Показать ещё
          </button>
        )}
        <div role="status">
          {loading ? (
            <div className={styles.orbit}>
              <SearchPlanet />
              <span>{hotels.length ? 'Ищем ещё отели…' : 'Ищем отели…'}</span>
            </div>
          ) : visible.length > 0 ? null : q && result?.error ? (
            <p className={styles.empty}>Поиск отелей временно недоступен</p>
          ) : q && result?.partial ? (
            <p className={styles.empty}>Пока не нашли этот отель. Попробуйте позже или укажите город.</p>
          ) : (
            <p className={styles.empty}>
              Не нашли совпадений. Попробуйте часть названия или укажите город.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
