'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, CaretDown, CaretUp, Copy, Headset, ShareNetwork, X } from '@phosphor-icons/react';
import { callbackNumber, editCallbackPhone } from './callback-phone';
import { userText } from './comparison';
import { HotelResults } from './hotel-results';
import { TurnProgress } from './turn-progress';
import styles from './putesha-inline.module.css';
import { requestChat } from './chat-api';
import { LEGAL_DOCS } from '@/lib/constants';

type Leg = { direct?: boolean; flightNo?: string; airline?: { name?: string }; origin?: { code?: string }; destination?: { code?: string }; departure?: string; arrival?: string };
export type Offer = { id?: string; lat?: number; long?: number; name: string; city?: string; image?: string; stars?: number; rating?: number; date?: string; nights?: number; meal?: string; price: number; searchType?: string; url?: string; travelers?: { adults: number; kidsAges?: number[] }; flightProof?: { outbound: Leg; inbound: Leg; verifiedAt: string } };
type Message = { role: 'user' | 'assistant'; text: string; offers?: Offer[] };
type Reply = { human?: boolean; operator?: string; version?: string; callbackSent?: boolean; paused?: boolean; status?: string; messages?: Message[]; answer?: string; offers?: Offer[]; searched?: boolean; url?: string; error?: string };
type Motion = 'idle' | 'done';
const assets = '/putesha-preview';
const meals: Record<string, string> = { RO: 'Без питания', BB: 'Завтраки', HB: 'Завтрак и ужин', FB: 'Трёхразовое питание', AI: 'Всё включено', UAI: 'Ультра всё включено' };
const date = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const https = (value?: string) => { try { return new URL(value || '').protocol === 'https:'; } catch { return false; } };
const api = (body: object): Promise<Reply> => requestChat(body);

function AssistantText({ text, compact }: { text:string; compact:boolean }) {
  const [full,setFull]=useState(false);
  const long=compact && (text.length>115 || text.split('\n').length>3);
  return <>
    <p className={styles.assistantMessage} style={long && !full ? {display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden'} : undefined}>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part,i)=>i%2?<strong key={i}>{part.slice(2,-2)}</strong>:part)}
    </p>
    {long && <button className={styles.copyAnswer} aria-expanded={full} onClick={()=>setFull(!full)}>{full?'Свернуть':'Читать полностью'}</button>}
  </>;
}

function Avatar() { return <span className={styles.avatar}><img src={`${assets}/idle.png`} alt="" /></span>; }
function AnimatedAvatar({ state, active, onFinished }: { state: Motion; active: boolean; onFinished: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const play = active && !reduced && state === 'done';
  useEffect(() => {
    const element = video.current;
    if (!element || !play) return;
    const sync = () => {
      if (document.hidden) element.pause();
      else void element.play().catch(() => { element.hidden = true; });
    };
    element.currentTime = 4.9;
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => { element.pause(); document.removeEventListener('visibilitychange', sync); };
  }, [play]);
  return <span className={styles.animatedAvatar}>
    <img src={`${assets}/idle.png`} alt="" />
    {play && <video ref={video} muted playsInline hidden src={`${assets}/search.mp4`}
      onPlaying={e => { e.currentTarget.hidden = false; }} onEnded={onFinished} onError={onFinished}
      aria-label="Путеша показывает класс" />}
  </span>;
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

function answerText(message: Message) {
  return [message.text, ...(message.offers || []).map(o => [
    [o.name, o.city].filter(Boolean).join(', '),
    [date(o.date), o.nights + ' ночей', meals[o.meal || ''] || o.meal,
      o.travelers?.adults && o.travelers.adults + ' взр.',
      o.travelers?.kidsAges?.length && 'Дети: ' + o.travelers.kidsAges.join(', '),
      o.price.toLocaleString('ru-RU') + ' ₽ ' + (o.searchType === 'package' ? 'за тур' : 'за проживание')].filter(Boolean).join(' · '),
    https(o.url) && o.url,
  ].filter(Boolean).join('\n'))].join('\n\n');
}

function CopyAnswer({ message }: { message: Message }) {
  const [status, setStatus] = useState('');
  const manual = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (status === 'manual') {
      manual.current?.scrollIntoView({ block: 'center' });
      manual.current?.select();
    }
  }, [status]);
  useEffect(() => {
    if (status !== 'ok') return;
    const timer = setTimeout(() => setStatus(''), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try { await navigator.clipboard.writeText(answerText(message)); setStatus('ok'); }
    catch { setStatus('manual'); }
  }
  return <>
    <button className={styles.copyAnswer} type="button" onClick={copy} aria-label="Скопировать ответ" title="Скопировать ответ">
      <Copy size={17} /><span role="status">{status === 'ok' ? 'Скопировано' : ''}</span>
    </button>
    {status === 'manual' && <label className={styles.info}>Скопируйте выделенный текст вручную
      <textarea className={styles.shareLink} rows={4} readOnly ref={manual} value={answerText(message)} onFocus={e => e.target.select()} />
    </label>}
  </>;
}

function isTouchScreen() {
  return window.matchMedia('(pointer: coarse)').matches;
}

// The gateway stores operator replies with the same role as bot messages.
function replyAuthor(text: string, operator?: string) {
  if (text === 'Менеджер завершил разговор. Снова отвечает Путеша.') return null;
  const name = text.split(': ', 1)[0];
  return text.startsWith(name + ': ') && ['Ольга', 'Артур', 'Менеджер', operator].includes(name) ? name : 'Путеша';
}

function SharePreview({ message, operator, close }: { message: Message; operator?: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const offers = message.offers?.length ? message.offers : null;
  const title = offers ? 'Подборка отелей от Путеши' : replyAuthor(message.text, operator) === 'Путеша' ? 'Ответ Путеши' : 'Сообщение из чата';
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function share() {
    setBusy(true);
    setStatus('');
    try {
      let link = url;
      if (!link) {
        const preview = offers ? offers.map(o => [o.name, o.city, o.date, o.nights, o.price, o.meal, o.searchType, o.travelers?.adults, o.travelers?.kidsAges]) : message.text;
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(preview)));
        const requestId = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
        const result = await api({ action: 'shareSelection', requestId });
        if (!result.url) throw new Error('Ссылка не получена.');
        link = result.url;
        if (!dialog.current?.open) return;
        setUrl(link);
      }
      if (navigator.share) {
        try {
          await navigator.share({ title, text: title, url: link });
          return;
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return;
        }
      }
      try { await navigator.clipboard.writeText(link); setStatus('Ссылка скопирована'); }
      catch { setStatus('Скопируйте ссылку из поля ниже'); }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Не удалось создать ссылку.');
    } finally { setBusy(false); }
  }
  return <dialog ref={dialog} className={styles.preview} aria-label={title} onCancel={close}>
    <div className={styles.previewTop}><strong>{title}</strong>
      <button type="button" aria-label="Закрыть предпросмотр" onClick={close}><X size={20} /></button>
    </div>
    <div className={styles.previewBody}>
      {offers ? offers.map((o,i) => <div key={i}><strong>{o.name}</strong>
        <p>{o.city} · {date(o.date)} · {o.nights} ночей · {o.price.toLocaleString('ru-RU')} ₽</p>
        <p>{[o.searchType === 'package' ? 'С перелётом' : 'Без перелёта', meals[o.meal || ''] || o.meal,
          o.travelers?.adults && o.travelers.adults + ' взр.', o.travelers?.kidsAges?.length && 'Дети: ' + o.travelers.kidsAges.join(', ')].filter(Boolean).join(' · ')}</p>
      </div>) : message.text}
    </div>
    <p>{offers ? 'По ссылке будут видны карточки отелей с условиями поездки, без переписки.' : 'По ссылке будет виден только этот ответ.'} Открыть её сможет любой, у кого она есть.</p>
    {status && <span role="status">{status}</span>}
    {url && <input className={styles.shareLink} aria-label="Ссылка для отправки" readOnly value={url} onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()} />}
    <button type="button" className={styles.publish} disabled={busy} onClick={share}>
      <ShareNetwork size={19} aria-hidden="true" />
      {busy ? 'Готовлю ссылку…' : url && !navigator.share ? 'Скопировать ссылку' : 'Поделиться'}
    </button>
  </dialog>;
}

export function PuteshaInline() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [longWait, setLongWait] = useState(false);
  useEffect(() => {
    if (!busy) { setLongWait(false); return; }
    const timer = setTimeout(() => setLongWait(true), 25_000);
    return () => clearTimeout(timer);
  }, [busy]);
  const [motion, setMotion] = useState<Motion>('idle');
  const [error, setError] = useState('');
  const [human, setHuman] = useState(false);
  const [operator, setOperator] = useState<string>();
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [callbackSent, setCallbackSent] = useState(false);
  const [callbackBusy, setCallbackBusy] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const number = callbackNumber(phone);
  const invalidPhone = !number && !!phone && (phoneTouched || phone.length === 18);
  const [consent, setConsent] = useState(false);
  const version = useRef<string | undefined>(undefined);
  const polling = useRef(false);
  const revision = useRef(0);
  const [preview, setPreview] = useState<Message | null>(null);
  useEffect(() => {
    if (location.hash !== '#putesha') return;
    try {
      const key = 'putesha.selection';
      const stored = sessionStorage.getItem(key);
      if (!stored) return;
      sessionStorage.removeItem(key);
      const { draft, expires } = JSON.parse(stored);
      if (typeof draft === 'string' && expires > Date.now()) setDraft(draft.slice(0, 1500));
    } catch { /* The regular chat remains available without storage. */ }
  }, []);
  const pending = useRef<{ question: string; requestId: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const returnFocus = useRef(false);
  const lastRead = useRef<Message[]>([]);
  const locked = useRef(false);
  const latest = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const resize = () => {
      const element = input.current;
      if (!element || !open) return;
      const list = log.current;
      const atEnd = list && list.scrollHeight - list.clientHeight - list.scrollTop < 4;
      element.style.height = 'auto';
      const style = window.getComputedStyle(element);
      const maximum = parseFloat(style.maxHeight) || 148;
      const minimum = parseFloat(style.minHeight) || 44;
      element.style.height = `${Math.min(maximum, Math.max(minimum, element.scrollHeight))}px`;
      element.style.overflowY = element.scrollHeight > maximum ? 'auto' : 'hidden';
      if (atEnd && !list.querySelector('h2')) list.scrollTop = list.scrollHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [draft, open]);
  const restore = async () => {
    setRestoring(true); setError('');
    try { const result = await api({ action: 'history' }); setMessages(result.messages || []); setHuman(!!result.human); setOperator(result.operator); version.current = result.version; setCallbackSent(!!result.callbackSent); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось открыть историю.'); }
    finally { setRestoring(false); }
  };
  useEffect(() => { void restore(); }, []);
  useEffect(() => {
    if (!open) return;
    const update = async () => {
      if (document.hidden || locked.current || polling.current) return;
      polling.current = true;
      const epoch = revision.current;
      try {
        const status = await api({ action: 'updates' });
        if (!locked.current && epoch === revision.current && (status.version !== version.current || !!status.human !== human)) {
          const result = await api({ action: 'history' });
          if (!locked.current && epoch === revision.current) { setMessages(result.messages || []); setHuman(!!result.human); setOperator(result.operator); version.current = result.version; setCallbackSent(!!result.callbackSent); }
        }
      } catch { /* A temporary update failure must not discard the current conversation. */ }
      finally { polling.current = false; }
    };
    const timer = setInterval(() => { void update(); }, 4000);
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [open, human]);
  useEffect(() => { const show = () => { if (location.hash === '#putesha') setOpen(true); }; show(); window.addEventListener('hashchange', show); return () => window.removeEventListener('hashchange', show); }, []);
  const close = () => {
    returnFocus.current = true;
    setOpen(false);
  };
  useLayoutEffect(() => {
    if (open) {
      const target = isTouchScreen() ? panel : input;
      target.current?.focus({ preventScroll: true });
    } else if (returnFocus.current) entry.current?.focus({ preventScroll: true });
    returnFocus.current = false;
  }, [open]);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const surface = panel.current;
    if (!open || !viewport || !surface) return;
    // Mobile keyboards shrink the visual viewport without resizing the layout viewport.
    const sync = () => {
      if (viewport.scale !== 1) return;
      const list = log.current;
      const atEnd = list && list.scrollHeight - list.clientHeight - list.scrollTop < 4;
      surface.style.setProperty('--visible-height', viewport.height + 'px');
      surface.style.setProperty('--visible-top', viewport.offsetTop + 'px');
      if (atEnd && !list.querySelector('h2')) list.scrollTop = list.scrollHeight;
    };
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !panel.current?.querySelector('dialog[open]')) close();
    };
    const outside = (event: MouseEvent) => {
      const surface = panel.current;
      if (!surface || surface.querySelector('dialog[open]')) return;
      const path = event.composedPath();
      if (!path.includes(surface) && !(entry.current && path.includes(entry.current))) setOpen(false);
    };
    document.addEventListener('click', outside, true);
    window.addEventListener('keydown', escape);
    const mobile = isTouchScreen() || window.matchMedia('(max-width: 600px)').matches;
    const original = document.body.style.overflow;
    if (mobile) document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('click', outside, true);
      window.removeEventListener('keydown', escape);
      if (mobile) document.body.style.overflow = original;
    };
  }, [open]);
  useLayoutEffect(() => {
    const list = log.current;
    if (!open || !list || lastRead.current === messages) return;
    lastRead.current = messages;
    if (!messages.length) list.scrollTop = 0;
    else if (busy || !latest.current) list.scrollTop = list.scrollHeight;
    else list.scrollTop += latest.current.getBoundingClientRect().top - list.getBoundingClientRect().top - 16;
  }, [open, messages, busy]);
  const send = async (text = draft) => {
    const question = text.trim();
    if (!question || locked.current || restoring) return;
    revision.current++; locked.current = true; setOpen(true); setError(''); setDraft(''); setBusy(true); setMotion('idle');
    if (!pending.current || pending.current.question !== question) pending.current = { question, requestId: crypto.randomUUID() };
    setMessages(previous => [...previous, { role: 'user', text: question }]);
    try {
      const result = await api({ action: 'message', ...pending.current });
      setHuman(!!result.human); setOperator(result.operator);
      if (!result.human) setMessages(previous => [...previous, { role: 'assistant', text: result.answer || '', ...(result.searched ? { offers: result.offers || [] } : {}) }]);
      pending.current = null;
      setMotion(result.human || (result.searched && !result.offers?.length) ? 'idle' : 'done');
    } catch (e) {
      setMessages(previous => previous.slice(0, -1)); setDraft(question); setMotion('idle');
      setError(e instanceof Error ? e.message : 'Не получилось получить ответ.');
    } finally {
      locked.current = false;
      setBusy(false);
      if (!isTouchScreen() && !panel.current?.inert) input.current?.focus({ preventScroll: true });
    }
  };
  const requestCallback = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!number || !consent || callbackBusy || callbackSent) return;
    setCallbackBusy(true); setError('');
    try {
      const result = await api({ action: 'callback', phone: number, consent: true });
      if (result.status !== 'sent') throw new Error('Не удалось передать заявку. Попробуйте ещё раз.');
      setCallbackSent(true); setCallbackOpen(false); setPhone(''); setConsent(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось заказать звонок.'); }
    finally { setCallbackBusy(false); }
  };
  const lastAssistant = messages.map(message => message.role).lastIndexOf('assistant');
  const selection = [...messages].reverse().find(m => m.role === 'assistant' && m.offers?.length) || messages[lastAssistant];
  return <aside data-open={open} className={styles.widget} aria-label="Помощник Путеша">
    <button id="putesha-entry" ref={entry} className={styles.entry} type="button"
      aria-label="Открыть переписку с Путешей" aria-controls="putesha-panel" aria-expanded={open}
      inert={open} onClick={() => setOpen(true)}>
      <Avatar />
      <strong>Путеша</strong>
      <span className={styles.prompt}>{draft.trim() ? 'Продолжить сообщение…' : 'Куда хотите поехать?'}</span>
      <span className={styles.expand}><CaretUp size={18} weight="bold" aria-hidden="true" /></span>
    </button>
    <section ref={panel} tabIndex={-1} className={styles.panel} data-open={open} inert={!open} role="dialog" aria-modal="false" aria-label="Разговор с Путешей" id="putesha-panel">
      <header className={styles.header}><div className={styles.identity}><AnimatedAvatar state={motion} active={open} onFinished={() => setMotion('idle')} /><div><strong>Путеша</strong><span role="status">{busy && human ? 'Передаю сообщение…' : longWait ? 'Ответ задерживается…' : human ? `В чате ${operator || 'менеджер'}` : 'Мои путешествия'}</span></div></div><div className={styles.actions}><button type="button" aria-label="Поделиться" title="Поделиться" disabled={busy || !selection} onClick={() => setPreview(selection)}><ShareNetwork size={21} /></button><button type="button" aria-label="Свернуть Путешу" onClick={close}><CaretDown size={20} aria-hidden="true" /></button></div></header>
      <div className={styles.log} ref={log} aria-label="Переписка">
        {!messages.length && !restoring && <div className={styles.welcome}><h2>Куда отправимся?</h2><p>Расскажите, какую поездку задумали. Помогу разобраться с вариантами и найти тур или отель.</p><div className={styles.suggestions}>{['Хочу к морю', 'Помоги выбрать направление'].map(text => <button key={text} type="button" onClick={() => { setDraft(text); input.current?.focus(); }}>{text}</button>)}</div></div>}
        {restoring && <p className={styles.info} role="status">Открываю переписку…</p>}
        {messages.map((message, index) => {
          if (message.role === 'user') return <div key={index} className={styles.userTurn}>
            <p className={styles.userMessage}>{userText(message.text)}</p>
          </div>;
          const author = replyAuthor(message.text, operator);
          const manager = author && author !== 'Путеша';
          return <div key={index} ref={index === lastAssistant ? latest : undefined} className={styles.assistantTurn}>
            {author && <div className={styles.author}>
              {manager ? <Headset size={20} aria-hidden="true" /> : <Avatar />}
              {manager && author !== 'Менеджер' ? 'Менеджер · ' + author : author}
            </div>}
            <AssistantText compact={!!message.offers?.length} text={manager ? message.text.slice(author.length + 2) : message.text} />
            {message.offers?.length ? <HotelResults offers={message.offers} key={JSON.stringify(message.offers.map(o => [o.name,o.price,o.date]))}
              detail={offer => <TourCard offer={offer} />} disabled={busy || restoring || human || !!draft.trim()}
              compare={message === selection && !human ? question => void send(question) : undefined} /> : null}
            <CopyAnswer message={message} />
          </div>;
        })}
        {open && busy && !human && pending.current && <TurnProgress requestId={pending.current.requestId} />}
        {error && <div className={styles.error} role="alert">{error}{!messages.length && <button type="button" onClick={() => void restore()}>Повторить загрузку</button>}</div>}
      </div>
      {preview && <SharePreview operator={operator} message={preview} close={() => setPreview(null)} />}
      {callbackOpen && <form className={styles.callback} onSubmit={event => void requestCallback(event)}>
        <label htmlFor="putesha-phone">Телефон для звонка</label>
        <input id="putesha-phone" type="tel" inputMode="tel" autoComplete="tel" required
          placeholder="+7 (999) 123-45-67" value={phone} disabled={callbackBusy}
          aria-invalid={invalidPhone} aria-describedby={invalidPhone ? 'putesha-phone-error' : undefined}
          onBlur={() => setPhoneTouched(true)}
          onChange={event => {
            const field = event.currentTarget;
            const inputType = (event.nativeEvent as InputEvent).inputType;
            const edit = editCallbackPhone(phone, field.value, field.selectionStart ?? field.value.length, inputType);
            setPhone(edit.value);
            setPhoneTouched(false);
            field.value = edit.value;
            field.setSelectionRange(edit.pos, edit.pos);
          }} />
        {invalidPhone && <span className={styles.phoneError} id="putesha-phone-error" role="status">
          {phone.length < 18 ? 'Введите 10 цифр после +7' : 'Проверьте код и номер телефона'}
        </span>}
        <label className={styles.consent}><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} /><span>Даю <a href={LEGAL_DOCS.personalData.url} target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</a> и принимаю <a href={LEGAL_DOCS.privacy.url} target="_blank" rel="noopener noreferrer">политику конфиденциальности</a> для обратного звонка.</span></label>
        <div><button type="submit" disabled={!number || !consent || callbackBusy}>{callbackBusy ? 'Отправляем…' : 'Заказать звонок'}</button><button type="button" disabled={callbackBusy} onClick={() => setCallbackOpen(false)}>Отмена</button></div>
      </form>}
      <div className={styles.service}>{callbackSent ? <span role="status">Заявка на звонок передана менеджеру</span> : <button type="button" onClick={() => setCallbackOpen(value => !value)}><Headset size={16} aria-hidden="true" />{human ? 'Заказать звонок' : 'Связаться с менеджером'}</button>}</div>
      <form className={styles.composer} onSubmit={event => { event.preventDefault(); void send(); }}>
        <label className={styles.srOnly} htmlFor="putesha-question">Сообщение Путеше</label>
        <textarea id="putesha-question" ref={input} rows={1} value={draft} maxLength={1500} placeholder={human ? `Сообщение ${operator || 'менеджеру'}…` : messages.length ? 'Уточнить пожелания…' : 'Куда хотите поехать?'} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !isTouchScreen() && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
        <button className={styles.send} type="submit" aria-label={busy ? 'Путеша готовит ответ' : 'Отправить сообщение'} title="Отправить" disabled={busy || restoring || !draft.trim()}><ArrowUp size={20} weight="bold" aria-hidden="true" /></button>
      </form>
    </section>
  </aside>;
}
