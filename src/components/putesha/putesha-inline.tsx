'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './putesha-inline.module.css';

/** Same-origin chat frame uses the existing signed session and server engine. */
export function PuteshaInline() {
  const frame = useRef<HTMLIFrameElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = useRef(false);
  const [height, setHeight] = useState(240);
  const [attempt, setAttempt] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    function measure(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== 'putesha:resize') return;
      const value = event.data.height;
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return;
      ready.current = true;
      if (timer.current) clearTimeout(timer.current);
      setUnavailable(false);
      setHeight(Math.min(16000, Math.max(220, Math.ceil(value))));
    }
    window.addEventListener('message', measure);
    frame.current?.contentWindow?.postMessage({ type: 'putesha:measure' }, window.location.origin);
    return () => { window.removeEventListener('message', measure); if (timer.current) clearTimeout(timer.current); };
  }, []);

  function loaded() {
    frame.current?.contentWindow?.postMessage({ type: 'putesha:measure' }, window.location.origin);
    if (timer.current) clearTimeout(timer.current);
    if (!ready.current) timer.current = setTimeout(() => setUnavailable(true), 12000);
  }

  function retry() {
    ready.current = false;
    setUnavailable(false);
    setAttempt(value => value + 1);
  }

  return (
    <section className={styles.section} aria-labelledby="putesha-heading" id="putesha">
      <div className="shell">
        <div className={styles.content}>
          <h2 id="putesha-heading" className={styles.title}>Куда хотите поехать?</h2>
          <p className={styles.description}>Расскажите Путеше о поездке — он поможет выбрать направление, найти тур или отель.</p>
          {unavailable && <div className={styles.error} role="status">Не удалось загрузить Путешу. <button onClick={retry} type="button">Попробовать ещё раз</button></div>}
          <iframe
            key={attempt}
            ref={frame}
            className={styles.frame}
            src={`/putesha/?embed=1&attempt=${attempt}`}
            title="Разговор с Путешей — подбор путешествия"
            loading="lazy"
            allow="clipboard-write"
            referrerPolicy="no-referrer"
            onLoad={loaded}
            onError={() => setUnavailable(true)}
            style={{ height }}
          />
          <p className={styles.note}>Можно писать своими словами. Переписка сохранится в этом браузере.</p>
        </div>
      </div>
    </section>
  );
}
