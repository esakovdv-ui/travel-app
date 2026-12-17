"""Weekly Motrip SEO check. Uses the existing monitor recipient, never CLI credentials."""
import concurrent.futures
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import sys
import urllib.request as http
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

ROOT = 'https://motrip.ru/'
STATE = Path('/var/lib/motrip-seo')
CONFIG = Path('/home/crs-radar/monitor/config.json')


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.h1 = 0
        self.canonical = []
        self.robots = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'h1':
            self.h1 += 1
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(a.get('href', '').rstrip('/'))
        if tag == 'meta' and a.get('name') in ('robots', 'googlebot', 'yandex'):
            self.robots.append(a.get('content', '').lower())


def read(url):
    with http.urlopen(url, timeout=16) as r:
        if r.status != 200 or r.url != url:
            raise ValueError('unexpected URL or status')
        return r.read(4_000_000).decode(), r.headers.get('X-Robots-Tag', '').lower()


def check(url):
    try:
        html, robots = read(url)
        page = Page()
        page.feed(html)
        problems = []
        if page.h1 != 1:
            problems.append('H1')
        if page.canonical != [url.rstrip('/')]:
            problems.append('canonical')
        if any('noindex' in s or s.strip() == 'none' for s in page.robots + [robots]):
            problems.append('noindex')
        return ', '.join(problems)
    except Exception as exc:
        return 'HTTP ' + str(getattr(exc, 'code', 'недоступен'))


def audit(urls):
    try:
        doc = ET.fromstring(read(ROOT + 'sitemap.xml')[0])
        found = list(dict.fromkeys(e.text for e in doc.findall('./{*}url/{*}loc')))
        if ROOT not in found or any(not u.startswith(ROOT) for u in found):
            raise ValueError('invalid sitemap')
        urls.extend(found)
        sample = urls[:100]
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            issues = [f'{urlsplit(u).path[:65]} — {v}' for u, v in zip(sample, pool.map(check, sample)) if v]
        result = f'Карта сайта — {len(urls)} URL. Проверки HTTP 200, H1, canonical и noindex прошли {len(sample)-len(issues)} из {len(sample)}.'
        return '\n'.join([result] + issues[:4])
    except Exception:
        return 'Не удалось проверить карту сайта. Нужна проверка https://motrip.ru/sitemap.xml'


def save(path, text):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(text, encoding='utf-8')
    tmp.replace(path)


def send(text):
    config = json.loads(CONFIG.read_text())
    payload = dict(chat_id=config['chatId'], text=text, disable_web_page_preview=True)
    req = http.Request('https://api.telegram.org/bot' + config['tgToken'] + '/sendMessage',
                       data=json.dumps(payload).encode(), headers={'Content-Type': 'application/json'})
    with http.urlopen(req, timeout=25) as r:
        answer = json.load(r)
    if not answer['ok'] or answer['result']['chat']['id'] != config['chatId']:
        raise ValueError('Telegram response')
    return answer['result']['message_id']


def run(mode, now):
    day = now.date().isoformat()
    receipt = STATE / (day + '.json')
    if mode not in ('preview', 'weekly'):
        raise ValueError('Invalid mode')
    if mode == 'weekly':
        if now.weekday() != 0 or now.hour < 10 or receipt.exists():
            return
    urls = []
    technical = audit(urls)
    try:
        # Python -I excludes the script directory. Only import from the root-owned installation.
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from motrip_search import report
        content, errors = report(now, urls)
    except Exception as exc:
        content = 'Не удалось собрать статистику API. Проверьте серверный модуль.'
        errors = [type(exc).__name__]
    message = f'SEO-отчёт · motrip.ru · {now:%d.%m.%Y}\n\n{content}\n\n{technical}'
    if mode == 'preview':
        print(message)
        return
    mid = send(message)
    record = dict(full=not errors, message_id=mid, time=now.isoformat(), errors=errors)
    save(receipt, json.dumps(record))
    print(day, 'accepted', mid, 'API errors', errors)


if __name__ == '__main__':
    os.umask(0o077)
    try:
        with (STATE / 'report.lock').open('a') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            run(sys.argv[1], dt.datetime.now(ZoneInfo('Europe/Moscow')))
    except Exception as exc:
        print(dt.datetime.now().isoformat(), 'SEO check failed', type(exc).__name__, getattr(exc, 'code', ''), file=sys.stderr)
        sys.exit(1)
