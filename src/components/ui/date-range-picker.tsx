'use client';
import { useState } from 'react';
import styles from './date-range-picker.module.css';

const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const DAYS_RU = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

export interface DateRangeValue {
  start: string | null; // YYYY-MM-DD
  end: string | null;   // YYYY-MM-DD
  flex: 0 | 1 | 2;
}

interface Props {
  value: DateRangeValue;
  onChange: (v: DateRangeValue) => void;
  onConfirm: () => void;
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function newYearRange(today = new Date()): DateRangeValue {
  const year = today.getFullYear();
  const january = today.getMonth() === 0 && today.getDate() < 8;
  return {
    start: toISO(january ? today : new Date(year, 11, 31)),
    end: toISO(new Date(january ? year : year + 1, 0, 8)),
    flex: 0,
  };
}

export function shortTripRange(range: DateRangeValue, today = new Date()): DateRangeValue {
  const start = range.start && range.start >= toISO(today)
    ? range.start
    : toISO(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  // Seven calendar days include both arrival and departure.
  const limit = parseISO(start);
  limit.setDate(limit.getDate() + 6);
  const last = toISO(limit);
  const end = range.end && range.end > start && range.end < last ? range.end : last;
  return { start, end, flex: 0 };
}

function addMonths(date: Date, n: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth() + n, 1);
  return d;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1; // 0=Пн
}

function nightsCount(start: string, end: string): number {
  return Math.round((parseISO(end).getTime() - parseISO(start).getTime()) / 86400000);
}

function nightsLabel(n: number): string {
  if (n === 1) return 'ночь';
  if (n >= 2 && n <= 4) return 'ночи';
  return 'ночей';
}

function formatRu(iso: string): string {
  return parseISO(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }).replace(' г.', '');
}

export function DateRangePicker({ value, onChange, onConfirm }: Props) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayISO = toISO(today);

  const [leftMonth, setLeftMonth] = useState<Date>(() => {
    const d = value.start ? parseISO(value.start) : today;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [hoverDate, setHoverDate] = useState<string | null>(null);

  const rightMonth = addMonths(leftMonth, 1);

  const [editing, setEditing] = useState<'start' | 'end' | null>(null);

  function editDate(field: 'start' | 'end') {
    setEditing(field);
    setHoverDate(null);
    const date = parseISO(value[field] ?? value.start ?? value.end ?? todayISO);
    setLeftMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }

  function handleDayClick(iso: string) {
    if (iso < todayISO) return;
    setHoverDate(null);
    if (editing === 'end') {
      if (iso <= (value.start ?? todayISO)) return;
      onChange({ ...value, end: iso });
      setEditing(value.start ? null : 'start');
    } else if (editing === 'start' || (!value.start && value.end)) {
      const end = value.end && iso < value.end ? value.end : null;
      onChange({ ...value, start: iso, end });
      setEditing(end ? null : 'end');
    } else if (!value.start || value.end || iso < value.start) {
      onChange({ ...value, start: iso, end: null });
    } else if (iso === value.start) {
      onChange({ ...value, start: null, end: null });
    } else {
      onChange({ ...value, end: iso });
    }
  }

  function dateChip(field: 'start' | 'end', label: string) {
    const date = value[field];
    return (
      <span className={`${styles.selectedChip} ${editing === field ? styles.editing : ''}`}>
        <button type="button" className={styles.editDate} aria-pressed={editing === field}
          aria-label={date ? `${label}: ${formatRu(date)}` : label}
          onClick={() => editDate(field)}>
          {date ? formatRu(date) : label}
        </button>
        {date && (
          <button type="button" className={styles.chipClear} aria-label={`Очистить: ${label}`}
            onClick={() => {
              setEditing(null);
              onChange(field === 'start' ? { ...value, start: null, end: null } : { ...value, end: null });
            }}>×</button>
        )}
      </span>
    );
  }

  const nights = value.start && value.end ? nightsCount(value.start, value.end) : null;

  const confirmLabel = value.start && value.end
    ? `${formatRu(value.start)} – ${formatRu(value.end)}, ${nights} ${nightsLabel(nights!)}`
    : 'Выберите даты';

  function renderMonth(monthDate: Date) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const daysCount = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfWeek(year, month);

    const cells: (string | null)[] = [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysCount }, (_, i) => toISO(new Date(year, month, i + 1))),
    ];

    // pad to full weeks
    while (cells.length % 7 !== 0) cells.push(null);

    return (
      <div className={styles.month}>
        <div className={styles.monthTitle}>{MONTHS_RU[month]} {year}</div>
        <div className={styles.daysHeader}>
          {DAYS_RU.map(d => (
            <span key={d} className={styles.dayName}>{d}</span>
          ))}
        </div>
        <div className={styles.daysGrid}>
          {cells.map((iso, i) => {
            if (!iso) return <span key={`e${i}`} className={styles.dayEmpty} />;

            const unavailable = iso < todayISO ||
              (editing === 'end' && iso <= (value.start ?? todayISO));
            const isStart = iso === value.start;
            const isEnd = iso === value.end;
            const effectiveEnd = value.end ?? hoverDate;
            const inRange = !!(value.start && effectiveEnd && iso > value.start && iso < effectiveEnd);
            const dayOfWeek = parseISO(iso).getDay();
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

            return (
              <button
                key={iso}
                type="button"
                disabled={unavailable}
                className={[
                  styles.day,
                  unavailable ? styles.dayPast : '',
                  isStart ? styles.dayStart : '',
                  isEnd ? styles.dayEnd : '',
                  (isStart || isEnd) && value.start && value.end ? styles.rangeEdge : '',
                  !isStart && !isEnd && inRange ? styles.dayInRange : '',
                  isWeekend && !unavailable && !isStart && !isEnd ? styles.dayWeekend : '',
                ].filter(Boolean).join(' ')}
                onClick={() => handleDayClick(iso)}
                onMouseEnter={() => { if (value.start && !value.end) setHoverDate(iso); }}
                onMouseLeave={() => setHoverDate(null)}
              >
                {parseISO(iso).getDate()}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.picker}>
      {/* Selected dates row */}
      <div className={styles.selectedRow}>
        {dateChip('start', 'Дата вылета')}
        <span className={styles.selectedArrow}>→</span>
        {dateChip('end', 'Дата возврата')}
      </div>

      {/* Calendars */}
      <div className={styles.calendars}>
        <button type="button" className={styles.navBtn} aria-label="Предыдущий месяц"
          onClick={() => setLeftMonth(m => addMonths(m, -1))}>‹</button>
        {renderMonth(leftMonth)}
        <div className={styles.secondMonth}>{renderMonth(rightMonth)}</div>
        <button type="button" className={styles.navBtn} aria-label="Следующий месяц"
          onClick={() => setLeftMonth(m => addMonths(m, 1))}>›</button>
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <div className={styles.flexOptions}>
          <button
            type="button"
            className={`${styles.flexBtn} ${value.flex === 0 ? styles.flexBtnActive : ''}`}
            onClick={() => onChange({ ...value, flex: 0 })}
          >Точные даты</button>
          <button
            type="button"
            className={`${styles.flexBtn} ${value.flex === 1 ? styles.flexBtnActive : ''}`}
            onClick={() => onChange({ ...value, flex: 1 })}
          >± 1 день</button>
          <button
            type="button"
            className={`${styles.flexBtn} ${value.flex === 2 ? styles.flexBtnActive : ''}`}
            onClick={() => onChange({ ...value, flex: 2 })}
          >± 2 дня</button>
        </div>
        <button
          type="button"
          className={styles.confirmBtn}
          disabled={!value.start || !value.end}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
