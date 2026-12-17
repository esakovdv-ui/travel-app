'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ClockCounterClockwise, PaperPlaneTilt, ShareNetwork, X } from '@phosphor-icons/react';
import styles from './putesha-inline.module.css';

type Leg = { direct?: boolean; flightNo?: string; airline?: { name?: string }; origin?: { code?: string }; destination?: { code?: string }; departure?: string; arrival?: string };
type Offer = { name: string; city?: string; image?: string; stars?: number; rating?: number; date?: string; nights?: number; meal?: string; price: number; searchType?: string; url?: string; travelers?: { adults: number; kidsAges?: number[] }; flightProof?: { outbound: Leg; inbound: Leg; verifiedAt: string } };
type Message = { role: 'user' | 'assistant'; text: string; offers?: Offer[] };
type Reply = { messages?: Message[]; answer?: string; offers?: Offer[]; searched?: boolean; url?: string; error?: string };
type Motion = 'idle' | 'busy' | 'done' | 'error';
const assets = '/putesha-preview';
const meals: Record<string, string> = { RO: 'Без питания', BB: 'Завтраки', HB: 'Завтрак и ужин', FB: 'Трёхразовое питание', AI: 'Всё включено', UAI: 'Ультра всё включено' };
const date = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const https = (value?: string) => { try { return new URL(value || '').protocol === 'https:'; } catch { return false; } };
async function api(body: object): Promise<Reply> {
  const response = await fetch('/putesha/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => { throw new Error('Не удалось связаться с Путешей. Попробуйте ещё раз.'); });
  if (!response.ok) throw new Error(result.error || 'Не получилось получить ответ. Попробуйте ещё раз.');
  return result;
}
function Avatar() { return <span className={styles.avatar}><img src={`${assets}/idle.png`} alt="" /></span>; }
function SearchMotion({ state, active }: { state: Motion; active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const element = video.current;
    if (!element || !active || reduced || state === 'error' || state === 'idle') { element?.pause(); return; }
    element.currentTime = state === 'done' ? 4.9 : 0;
    void element.play().catch(() => {});
  }, [state, reduced, active]);
  useEffect(() => {
    const stop = () => { if (document.hidden) video.current?.pause(); else if (active && !reduced && state === 'busy') void video.current?.play().catch(() => {}); };
    document.addEventListener('visibilitychange', stop);
    return () => document.removeEventListener('visibilitychange', stop);
  }, [state, reduced, active]);
  return <div className={styles.motion}>
    {reduced || state === 'error' ? <img src={`${assets}/idle.png`} alt="Путеша" /> : <video ref={video} muted playsInline preload="auto" poster={`${assets}/idle.png`} aria-label={state === 'done' ? 'Путеша показывает класс' : 'Путеша работает за ноутбуком'} onTimeUpdate={() => { const element = video.current; if (element && state === 'busy' && element.currentTime >= 4.7) element.currentTime = 1.65; }}><source src={`${assets}/search.mp4`} type="video/mp4" /></video>}
    <div><strong>{state === 'busy' ? 'Путеша разбирается в запросе' : state === 'done' ? 'Готово!' : 'Попробуем ещё раз'}</strong><p>{state === 'busy' ? 'Проверяю условия. Можно свернуть окно — ответ сохранится.' : state === 'done' ? 'Ответ уже в переписке.' : 'Ваш запрос сохранился в поле ввода.'}</p></div>
  </div>;
}
function TourCard({ offer }: { offer: Offer }) {
  const proof = offer.flightProof;
  return <article className={styles.hotel}>
    {https(offer.image) && <img className={styles.photo} src={offer.image} alt={offer.name} loading="lazy" referrerPolicy="no-referrer" />}
    <div className={styles.hotelBody}><div className={styles.hotelMeta}>{offer.city}{offer.stars ? <span className={styles.stars}> {'★'.repeat(Math.min(5, Math.max(0, offer.stars)))}</span> : null}{offer.rating ? <span className={styles.rating}> {offer.rating} / 10</span> : null}</div>
    <h3>{offer.name}</h3><p className={styles.facts}>{date(offer.date)} · {offer.nights} ночей{offer.travelers ? ` · ${offer.travelers.adults} взрослых${offer.travelers.kidsAges?.length ? ' · дети: ' + offer.travelers.kidsAges.map(age => `${age} лет`).join(', ') : ' · без детей'}` : ''}</p>
    {offer.meal && <p className={styles.facts}>{meals[offer.meal] || offer.meal}</p>}
    {proof?.outbound?.direct === true && proof?.inbound?.direct === true && <div className={styles.flights}><strong>Прямые туда и обратно</strong>{([['Туда', proof.outbound], ['Обратно', proof.inbound]] as const).map(([label, leg]) => <p key={label}>{label}: {leg.origin?.code} → {leg.destination?.code} · {leg.flightNo}<br /><span>{date(leg.departure)} {leg.departure?.slice(11, 16)} → {date(leg.arrival)} {leg.arrival?.slice(11, 16)} · {leg.airline?.name}</span></p>)}<small>Время местное · проверено {new Date(proof.verifiedAt).toLocaleString('ru-RU')}</small></div>}
    <div className={styles.priceRow}><div><strong>{Number(offer.price).toLocaleString('ru-RU')} ₽</strong><span>{offer.searchType === 'package' ? 'за тур' : 'за проживание'}</span></div>{https(offer.url) && <a href={offer.url} target="_blank" rel="noopener noreferrer">К бронированию</a>}</div></div>
  </article>;
}

export function PuteshaInline() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [motion, setMotion] = useState<Motion>('idle');
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const pending = useRef<{ question: string; requestId: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const entry = useRef<HTMLTextAreaElement>(null);
  const locked = useRef(false);
  const latest = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const resize = () => {
      for (const element of [entry.current, input.current]) {
        if (!element || !element.getClientRects().length) continue;
        element.style.height = 'auto';
        const style = window.getComputedStyle(element);
        const maximum = parseFloat(style.maxHeight) || 148;
        const minimum = parseFloat(style.minHeight) || 44;
        element.style.height = `${Math.min(maximum, Math.max(minimum, element.scrollHeight))}px`;
        element.style.overflowY = element.scrollHeight > maximum ? 'auto' : 'hidden';
      }
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [draft, open]);
  const restore = async () => {
    setRestoring(true); setError('');
    try { const result = await api({ action: 'history' }); setMessages(result.messages || []); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось открыть историю.'); }
    finally { setRestoring(false); }
  };
  useEffect(() => { void restore(); }, []);
  useEffect(() => { const show = () => { if (location.hash === '#putesha') setOpen(true); }; show(); window.addEventListener('hashchange', show); return () => window.removeEventListener('hashchange', show); }, []);
  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); entry.current?.focus({ preventScroll: true }); } };
    window.addEventListener('keydown', escape);
    const mobile = window.matchMedia('(max-width: 600px)').matches;
    const original = document.body.style.overflow;
    if (mobile) document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', escape); if (mobile) document.body.style.overflow = original; };
  }, [open]);
  useEffect(() => { if (open && log.current) { if (busy) log.current.scrollTop = log.current.scrollHeight; else latest.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); } }, [open, messages, busy]);
  const close = () => { setOpen(false); requestAnimationFrame(() => entry.current?.focus({ preventScroll: true })); };
  const send = async () => {
    const question = draft.trim();
    if (!question || locked.current || restoring) return;
    locked.current = true; setOpen(true); setError(''); setShareStatus(''); setDraft(''); setBusy(true); setMotion('busy');
    if (!pending.current || pending.current.question !== question) pending.current = { question, requestId: crypto.randomUUID() };
    setMessages(previous => [...previous, { role: 'user', text: question }]);
    try {
      const result = await api({ action: 'message', ...pending.current });
      setMessages(previous => [...previous, { role: 'assistant', text: result.answer || '', ...(result.searched ? { offers: result.offers || [] } : {}) }]);
      pending.current = null;
      setMotion(result.searched && !result.offers?.length ? 'idle' : 'done');
    } catch (e) {
      setMessages(previous => previous.slice(0, -1)); setDraft(question); setMotion('error');
      setError(e instanceof Error ? e.message : 'Не получилось получить ответ.');
    } finally { locked.current = false; setBusy(false); input.current?.focus({ preventScroll: true }); }
  };
  const share = async () => {
    if (!window.confirm('Создать ссылку на копию переписки? Её сможет прочитать любой, у кого есть ссылка.')) return;
    setSharing(true); setShareStatus('');
    try { const result = await api({ action: 'share' }); if (!result.url) throw new Error('Ссылка не получена.'); setShareUrl(result.url); try { await navigator.clipboard.writeText(result.url); setShareStatus('Ссылка скопирована'); } catch { setShareStatus('Скопируйте ссылку ниже'); } }
    catch (e) { setShareStatus(e instanceof Error ? e.message : 'Не удалось создать ссылку.'); }
    finally { setSharing(false); }
  };
  const questionField = (inline: boolean) => <form className={inline ? styles.entryForm : styles.composer} onSubmit={event => { event.preventDefault(); void send(); }}>
    {inline && <button className={styles.intro} type="button" onClick={() => setOpen(true)} aria-label="Открыть переписку с Путешей"><Avatar /><span><strong>Путеша</strong><small>Ваш попутчик</small></span></button>}
    <label className={styles.srOnly} htmlFor={inline ? 'putesha-entry' : 'putesha-question'}>Сообщение Путеше</label>
    <textarea id={inline ? 'putesha-entry' : 'putesha-question'} ref={inline ? entry : input} rows={1} value={draft} maxLength={1500} placeholder={inline ? 'Куда хотите поехать?' : 'Уточнить пожелания…'} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
    <button className={styles.send} type="submit" aria-label={busy ? 'Путеша готовит ответ' : 'Отправить сообщение'} title="Отправить" disabled={busy || restoring || !draft.trim()}><PaperPlaneTilt size={21} weight="fill" aria-hidden="true" /></button>
  </form>;
  const lastAssistant = messages.map(message => message.role).lastIndexOf('assistant');
  return <aside className={styles.widget} aria-label="Помощник Путеша">
    {!open && <div className={styles.entry}>{questionField(true)}<span className={styles.entryHint}>{busy ? 'Путеша готовит ответ — открыть переписку' : 'Расскажите о поездке своими словами'}</span></div>}
    <section className={styles.panel} hidden={!open} role="dialog" aria-modal="false" aria-label="Разговор с Путешей" id="putesha-panel">
      <header className={styles.header}><div className={styles.identity}><Avatar /><div><strong>Путеша</strong><span>Мои путешествия</span></div></div><div className={styles.actions}><button type="button" aria-label="К началу переписки" title="К началу переписки" onClick={() => log.current?.scrollTo({ top: 0, behavior: 'smooth' })}><ClockCounterClockwise size={21} /></button><button type="button" aria-label="Поделиться перепиской" title="Поделиться" disabled={sharing || busy || !messages.some(message => message.role === 'user')} onClick={() => void share()}><ShareNetwork size={21} /></button><button type="button" aria-label="Свернуть Путешу" onClick={close}><X size={23} /></button></div></header>
      <div className={styles.log} ref={log} aria-label="Переписка">
        {!messages.length && !restoring && <div className={styles.welcome}><img src={`${assets}/idle.png`} alt="Путеша — ваш попутчик" /><h2>Куда отправимся?</h2><p>Расскажите, какую поездку задумали. Помогу разобраться с вариантами и найти тур или отель.</p><div className={styles.suggestions}>{['Хочу к морю', 'Помоги выбрать направление'].map(text => <button key={text} type="button" onClick={() => { setDraft(text); input.current?.focus(); }}>{text}</button>)}</div></div>}
        {restoring && <p className={styles.info} role="status">Открываю переписку…</p>}
        {messages.map((message, index) => <div key={index} ref={index === lastAssistant ? latest : undefined} className={message.role === 'user' ? styles.userTurn : styles.assistantTurn}><p className={message.role === 'user' ? styles.userMessage : styles.assistantMessage}>{message.text}</p>{index === lastAssistant && !busy && motion === 'done' && <SearchMotion state="done" active={open} />}{message.offers?.length ? <div className={styles.offers}><small>Цены и наличие — на момент ответа</small>{message.offers.map((offer, offerIndex) => <TourCard key={offerIndex} offer={offer} />)}</div> : null}</div>)}
        {busy && <div role="status"><SearchMotion state={motion} active={open} /></div>}
        {error && <div className={styles.error} role="alert">{error}{!messages.length && <button type="button" onClick={() => void restore()}>Повторить загрузку</button>}</div>}
        {shareStatus && <p className={styles.info} role="status">{shareStatus}</p>}{shareUrl && <input className={styles.shareLink} aria-label="Ссылка на копию переписки" readOnly value={shareUrl} onFocus={event => event.target.select()} />}
      </div>
      {questionField(false)}<p className={styles.footnote}>Переписка сохраняется. Цены проверяйте при бронировании.</p>
    </section>
  </aside>;
}
