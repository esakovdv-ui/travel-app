'use client';
import { useState, useEffect, useRef } from 'react';
import {
  MagnifyingGlassIcon, MapPinIcon, CalendarBlankIcon,
  UsersThreeIcon, AirplaneTakeoffIcon, BuildingsIcon, XIcon,
} from '@/components/icons';
import { DateRangePicker, DateRangeValue, newYearRange, shortTripRange } from './date-range-picker';
import { DestinationSearch } from './destination-search';
import { restore, type Choice } from '@/lib/kuda';
import styles from './search-bar.module.css';

export type SearchTab = 'stays' | 'experiences';

export interface SearchBarValues {
  toCountry: string;
  toCity?: string;
  hotelId?: string;
  label?: string;
  startDateFrom: string;
  startDateTill: string;
  endDateFrom: string;
  endDateTill: string;
  adults: number;
  kids: number;
  kidsAges: number[];
  fromCity: string;
  tab: SearchTab;
}

export interface SearchBarSnapshot {
  destinationLabel: string;
  whenLabel: string;
  guestsLabel: string;
}

import type { GuideSelection } from '@/lib/guide-search';

interface Props {
  guide?: boolean;
  showShortcuts?: boolean;
  initialValues?: Partial<SearchBarValues>;
  onSearch: (v: SearchBarValues) => void;
  loading?: boolean;
  showTabs?: boolean;
  initialTab?: SearchTab;
  tab?: SearchTab;           // controlled from outside
  onTabChange?: (t: SearchTab) => void;
  onValuesChange?: (snap: SearchBarSnapshot) => void;
}

const TABS = [
  { id: 'stays' as SearchTab,       label: 'Отели',  hint: 'Без перелёта',          icon: <BuildingsIcon weight="light" size={16} /> },
  { id: 'experiences' as SearchTab, label: 'Туры',   hint: 'Проживание + перелёт',   icon: <AirplaneTakeoffIcon weight="light" size={16} /> },
];

const FROM_CITIES = [
  { code: 'Moscow',           name: 'Москва' },
  { code: 'Saint Petersburg', name: 'Санкт-Петербург' },
  { code: 'Ekaterinburg',     name: 'Екатеринбург' },
  { code: 'Novosibirsk',      name: 'Новосибирск' },
  { code: 'Kazan',            name: 'Казань' },
  { code: 'Krasnodar',        name: 'Краснодар' },
  { code: 'Samara',           name: 'Самара' },
];

function isoToLT(iso: string, flex: number, sign: 1 | -1): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + sign * flex);
  return `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
}

/**
 * ДД.ММ.ГГГГ → ГГГГ-ММ-ДД. Возвращает '' на всём, что не является реальной
 * календарной датой, иначе битый параметр в URL доезжает до new Date()
 * и поле рендерит «NaN undefined».
 */
function ltToISO(s: string): string {
  if (!s) return '';
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);
  if (!m) return '';
  const [, dd, mm, yyyy] = m;
  const iso = `${yyyy}-${mm}-${dd}`;
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return '';
  // отсекаем перенос вроде 31.02 → 3 марта
  if (d.getDate() !== Number(dd) || d.getMonth() + 1 !== Number(mm)) return '';
  return iso;
}

function ageLabel(n: number) {
  if (n === 1) return 'год';
  if (n >= 2 && n <= 4) return 'года';
  return 'лет';
}

function nightsWord(n: number) {
  if (n === 1) return 'ночь';
  if (n >= 2 && n <= 4) return 'ночи';
  return 'ночей';
}

export function SearchBar({
  guide, showShortcuts, initialValues, onSearch, loading,
  showTabs = false, initialTab, tab: tabProp, onTabChange, onValuesChange,
}: Props) {
  const [internalTab, setInternalTab] = useState<SearchTab>(
    tabProp ?? initialValues?.tab ?? initialTab ?? 'stays'
  );
  const tab = tabProp ?? internalTab;
  const showFromCity = tab === 'experiences';

  function handleTabChange(t: SearchTab) {
    if (tabProp === undefined) setInternalTab(t);
    onTabChange?.(t);
  }

  const [destination, setDestination] = useState<Choice | null>(() => restore(initialValues));
  const [fromCity, setFromCity] = useState(initialValues?.fromCity ?? 'Moscow');
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: initialValues?.startDateFrom ? ltToISO(initialValues.startDateFrom) : null,
    end:   initialValues?.endDateFrom   ? ltToISO(initialValues.endDateFrom)   : null,
    flex:  0,
  });
  const [adults, setAdults] = useState(initialValues?.adults ?? 2);
  const [kids, setKids] = useState(initialValues?.kids ?? 0);
  const [kidsAges, setKidsAges] = useState<number[]>(initialValues?.kidsAges ?? []);
  const [activeField, setActiveField] = useState<string | null>(null);

  useEffect(() => {
    if (!guide) return;
    function selectPlace(event: Event) {
      const { country, city } = (event as CustomEvent<GuideSelection>).detail;
      if (country) {
        const place = restore({ toCountry: country, toCity: city });
        if (!place) return;
        setDestination(place);
      }
      setActiveField(country || destination ? 'when' : 'where');
    }
    window.addEventListener('guide-select', selectPlace);
    return () => window.removeEventListener('guide-select', selectPlace);
  }, [guide, destination]);
  const kidsShortcut = useRef<HTMLButtonElement>(null);
  const addChild = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (activeField === 'who' && document.activeElement === kidsShortcut.current) {
      addChild.current?.focus({ preventScroll: true });
    }
  }, [activeField]);

  const wrapRef = useRef<HTMLDivElement>(null);

  // Закрываем поповер при клике вне компонента
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setActiveField(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Labels
  const whenLabel = (() => {
    if (!dateRange.start || !dateRange.end) return null;
    const s = new Date(dateRange.start + 'T00:00:00');
    const e = new Date(dateRange.end + 'T00:00:00');
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
    const n = Math.round((e.getTime() - s.getTime()) / 86400000);
    const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const fmt = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return `${fmt(s)} – ${fmt(e)}, ${n} ${nightsWord(n)}${dateRange.flex > 0 ? ` ±${dateRange.flex}д` : ''}`;
  })();

  const guestsLabel = `${adults} взр.${kids > 0 ? `, ${kids} дет.` : ''}`;
  const fromCityName = FROM_CITIES.find(c => c.code === fromCity)?.name ?? fromCity;

  // Notify parent of current values (for compact pill)
  useEffect(() => {
    onValuesChange?.({
      destinationLabel: destination?.label ?? '',
      whenLabel: whenLabel ?? '',
      guestsLabel,
    });
  }, [destination, whenLabel, guestsLabel, onValuesChange]);

  function toggle(field: string) {
    setActiveField(v => v === field ? null : field);
  }

  function fieldKeys(event: React.KeyboardEvent<HTMLDivElement>, field: string) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(field);
    } else if (event.key === 'Escape') {
      setActiveField(null);
    }
  }

  function handleKidsChange(n: number) {
    const next = Math.max(0, n);
    setKids(next);
    setKidsAges(prev =>
      prev.length < next
        ? [...prev, ...Array(next - prev.length).fill(5)]
        : prev.slice(0, next)
    );
  }

  function handleSubmit(e: React.SyntheticEvent) {
    e.preventDefault();
    if (!destination) { setActiveField('where'); return; }
    if (!dateRange.start || !dateRange.end) { setActiveField('when'); return; }
    onSearch({
      toCountry:     destination.toCountry,
      hotelId: destination.hotelId,
      label: destination.label,
      toCity:        destination.toCity,
      startDateFrom: isoToLT(dateRange.start, dateRange.flex, -1),
      startDateTill: isoToLT(dateRange.start, dateRange.flex,  1),
      endDateFrom:   isoToLT(dateRange.end,   dateRange.flex, -1),
      endDateTill:   isoToLT(dateRange.end,   dateRange.flex,  1),
      adults, kids, kidsAges, fromCity, tab,
    });
    setActiveField(null);
  }

  return (
    <div className={styles.wrap} ref={wrapRef}>
      {/* Tabs */}
      {showTabs && (
        <div className={styles.tabs} role="tablist">
          {TABS.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}
              onClick={() => handleTabChange(t.id)}
            >
              <span className={styles.tabIcon}>{t.icon}</span>
              <span className={styles.tabText}>
                <span className={styles.tabLabel}>{t.label}</span>
                <span className={styles.tabHint}>{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={`${styles.bar} ${showFromCity ? styles.barTours : ''} ${guide && showFromCity ? styles.guideTours : ''}`}>

          {/* Откуда — только для туров */}
          {showFromCity && (<>
            <div
              className={`${styles.seg} ${styles.segFrom} ${activeField === 'from' ? styles.segActive : ''}`}
              onClick={() => toggle('from')}
              onKeyDown={e => fieldKeys(e, 'from')} aria-expanded={activeField === 'from'}
              role="button" tabIndex={0}
            >
              <span className={styles.segRow}>
                <AirplaneTakeoffIcon weight="regular" size={14} />
                <span className={styles.segLabel}>Откуда</span>
              </span>
              <span className={styles.segValue}>{fromCityName}</span>
              {activeField === 'from' && (
                <div className={styles.popover} onClick={e => e.stopPropagation()}>
                  {FROM_CITIES.map(c => (
                    <button key={c.code} type="button"
                      className={`${styles.popoverRow} ${fromCity === c.code ? styles.popoverRowActive : ''}`}
                      onClick={() => { setFromCity(c.code); setActiveField(null); }}
                    >{c.name}</button>
                  ))}
                </div>
              )}
            </div>
            <div className={`${styles.div} ${styles.divFrom} ${activeField === 'from' || activeField === 'where' ? styles.divHidden : ''}`} />
          </>)}

          {/* Куда */}
          <div
            className={`${styles.seg} ${styles.segWhere} ${activeField === 'where' ? styles.segActive : ''}`}
            onClick={() => setActiveField('where')}
            onKeyDown={e => {
              if (e.key === 'Escape') setActiveField(null);
              if (e.target === e.currentTarget && ['Enter',' '].includes(e.key)) {
                e.preventDefault();
                setActiveField('where');
              }
            }}
            role={activeField === 'where' ? undefined : 'button'} tabIndex={activeField === 'where' ? undefined : 0}
          >
            <span className={styles.segRow}>
              <MapPinIcon weight="regular" size={14} />
              <span className={styles.segLabel}>Куда</span>
            </span>
            {activeField === 'where' ? (
              <DestinationSearch
                value={destination}
                onChange={setDestination}
                onSelect={() => setActiveField('when')}
              />
            ) : (
              <span className={`${styles.segValue} ${!destination ? styles.segPlaceholder : ''}`}>
                {destination?.label ?? 'Страна, курорт, город или отель'}
              </span>
            )}
          </div>

          <div className={`${styles.div} ${styles.divWhere} ${activeField === 'where' || activeField === 'when' ? styles.divHidden : ''}`} />

          {/* Когда */}
          <div
            className={`${styles.seg} ${styles.segWhen} ${activeField === 'when' ? styles.segActive : ''}`}
            onClick={() => toggle('when')}
            onKeyDown={e => fieldKeys(e, 'when')} aria-expanded={activeField === 'when'}
            role="button" tabIndex={0}
          >
            <span className={styles.segRow}>
              <CalendarBlankIcon weight="regular" size={14} />
              <span className={styles.segLabel}>Когда</span>
            </span>
            <span className={`${styles.segValue} ${!whenLabel ? styles.segPlaceholder : ''}`}>
              {whenLabel ?? 'Выберите даты'}
            </span>
            {activeField === 'when' && (
              <div className={`${styles.popover} ${styles.popoverCalendar} ${guide ? styles.guideCalendar : ''}`} onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  className={styles.calendarClose}
                  onClick={() => setActiveField(null)}
                  aria-label="Закрыть календарь"
                >
                  <XIcon weight="bold" size={16} />
                </button>
                <DateRangePicker
                  value={dateRange}
                  onChange={setDateRange}
                  onConfirm={() => setActiveField('who')}
                />
              </div>
            )}
          </div>

          <div className={`${styles.div} ${activeField === 'when' || activeField === 'who' ? styles.divHidden : ''}`} />

          {/* Кто */}
          <div
            className={`${styles.seg} ${styles.segWho} ${activeField === 'who' ? styles.segActive : ''}`}
            onClick={() => toggle('who')}
            onKeyDown={e => fieldKeys(e, 'who')} aria-expanded={activeField === 'who'}
            role="button" tabIndex={0}
          >
            <div className={styles.segText}>
              <span className={styles.segRow}>
                <UsersThreeIcon weight="regular" size={14} />
                <span className={styles.segLabel}>Кто едет</span>
              </span>
              <span className={styles.segValue}>{guestsLabel}</span>
            </div>
            <button className={styles.submitBtn} aria-label="Поиск" type="submit" disabled={loading}>
              <MagnifyingGlassIcon weight="bold" size={15} />
              <span className={styles.submitBtnText}>{loading ? 'Ищем...' : 'Поиск'}</span>
            </button>
            {activeField === 'who' && (
              <div className={`${styles.popover} ${styles.popoverRight}`} onClick={e => e.stopPropagation()}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    setActiveField(null);
                    kidsShortcut.current?.focus();
                  }
                }}
              >
                <div className={styles.guestRow}>
                  <div>
                    <p className={styles.guestLabel}>Взрослые</p>
                    <p className={styles.guestHint}>От 13 лет</p>
                  </div>
                  <div className={styles.counter}>
                    <button type="button" className={styles.counterBtn} aria-label="Убрать взрослого" disabled={adults <= 1} onClick={() => setAdults(v => Math.max(1, v - 1))}>−</button>
                    <span className={styles.counterVal}>{adults}</span>
                    <button type="button" className={styles.counterBtn} aria-label="Добавить взрослого" disabled={adults >= 8} onClick={() => setAdults(v => Math.min(8, v + 1))}>+</button>
                  </div>
                </div>
                <div className={styles.guestRow}>
                  <div>
                    <p className={styles.guestLabel}>Дети</p>
                    <p className={styles.guestHint}>До 12 лет</p>
                  </div>
                  <div className={styles.counter}>
                    <button type="button" aria-label="Убрать ребёнка" className={styles.counterBtn} onClick={() => handleKidsChange(kids - 1)} disabled={kids === 0}>−</button>
                    <span className={styles.counterVal}>{kids}</span>
                    <button type="button" ref={addChild} aria-label="Добавить ребёнка" className={styles.counterBtn} onClick={() => handleKidsChange(kids + 1)}>+</button>
                  </div>
                </div>
                {kidsAges.length > 0 && (
                  <div className={styles.kidsAges}>
                    <p className={styles.kidsAgesTitle}>Возраст детей</p>
                    {kidsAges.map((age, i) => (
                      <div key={i} className={styles.kidsAgeRow}>
                        <span className={styles.guestHint}>Ребёнок {i + 1}</span>
                        <select aria-label={`Возраст ребёнка ${i + 1}`} className={styles.ageSelect} value={age}
                          onChange={e => { const next = [...kidsAges]; next[i] = +e.target.value; setKidsAges(next); }}
                        >
                          {Array.from({ length: 18 }, (_, n) => (
                            <option key={n} value={n}>{n === 0 ? 'До 1 года' : `${n} ${ageLabel(n)}`}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </form>
      {showShortcuts && (
        <div className={styles.searchPills} role="group" aria-label="Быстрые настройки поиска">
          <button type="button" className={styles.searchPill} onClick={() => {
            setDestination(restore({ toCountry: 'TR' }));
            setActiveField(null);
          }}>Популярно: Турция</button>
          <button type="button" className={styles.searchPill} onClick={() => {
            setDateRange(newYearRange());
            setActiveField(null);
          }}>На новогодние</button>
          <button type="button" ref={kidsShortcut} className={styles.searchPill} aria-expanded={activeField === 'who'}
            onClick={() => toggle('who')}>С детьми</button>
          <button type="button" className={styles.searchPill} onClick={() => {
            setDateRange(shortTripRange(dateRange));
            setActiveField(null);
          }}>До 7 дней</button>
        </div>
      )}
    </div>
  );
}
