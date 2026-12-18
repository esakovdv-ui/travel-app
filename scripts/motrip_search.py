from pathlib import Path
import datetime as dt
import json
import re
import time
from zoneinfo import ZoneInfo
import jwt
import requests
from urllib.parse import quote

HOME = Path('/opt/motrip-seo')
SITE = 'https://motrip.ru/'
GBASE = 'https://www.googleapis.com/webmasters/v3/sites/' + quote(SITE, safe='')
YBASE = 'https://api.webmaster.yandex.net/v4/user'


def fetch(url, **kw):
    r = requests.request('POST' if 'data' in kw or 'json' in kw else 'GET',
                         url, timeout=(5, 15), allow_redirects=False, **kw)
    r.raise_for_status()
    return r.json()


def google():
    now = int(time.time())
    endpoint = 'https://oauth2.googleapis.com/token'
    claims = dict(iss='motrip-seo-reader@motrip-seo.iam.gserviceaccount.com',
                  scope='https://www.googleapis.com/auth/webmasters.readonly',
                  aud=endpoint, exp=now+1800, iat=now)
    assertion = jwt.encode(claims, (HOME/'google.pem').read_bytes(), algorithm='RS256')
    t = fetch(endpoint, data={'assertion': assertion, 'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer'})
    return {'Authorization': 'Bearer ' + t['access_token']}


def yandex(force=False):
    path = HOME/'yandex.json'
    c = json.loads(path.read_text())
    if force or c['expires_at'] < time.time()+21*86400:
        fresh = fetch('https://oauth.yandex.ru/token', data=dict(
            grant_type='refresh_token', refresh_token=c['refresh_token'],
            client_id=c['client_id'], client_secret=(HOME/'yandex.secret').read_text().strip()))
        c.update(fresh, expires_at=time.time()+fresh['expires_in'])
        temp = path.with_suffix('.new')
        temp.write_text(json.dumps(c))
        temp.chmod(0o600)
        temp.replace(path)
    headers = {'Authorization': 'OAuth ' + c['access_token']}
    uid = int(fetch(YBASE, headers=headers)['user_id'])
    return f'{YBASE}/{uid}/hosts/https:motrip.ru:443', headers


DAY = dt.timedelta(days=1)


def window(end, week=0):
    last = end - 7 * week * DAY
    return [(last - i * DAY).isoformat() for i in range(6, -1, -1)]


def metrics(data, dates):
    rows = [data[d] for d in dates if d in data]
    if not rows:
        return None
    shows = sum(r[0] for r in rows)
    clicks = sum(r[1] for r in rows)
    ctr = 100 * clicks / shows if shows else None
    pos = None
    if shows and all(not n or p is not None for n, _, p in rows):
        pos = sum(n * (p or 0) for n, _, p in rows) / shows
    return shows, clicks, ctr, pos


def describe(data, today):
    eligible = [d for d in data if d < today.isoformat()]
    if not eligible:
        return 'Нет завершённых дней со статистикой.', None
    end = dt.date.fromisoformat(max(eligible))
    a, b = window(end), window(end, 1)
    now = metrics(data, a)
    old = metrics(data, b) if all(d in data for d in a+b) else None
    result = [f'{a[0]} — {a[-1]} · дней с данными {sum(d in data for d in a)}/7']
    if old:
        result.append(f'Сравнение с {b[0]} — {b[-1]}')
    else:
        result.append('Для сравнения не хватает 14 полных дней.')
    for i, label in enumerate(['Показы', 'Клики', 'CTR', 'Средняя позиция']):
        val = now[i]
        fmt = '.0f' if i < 2 else '.2f'
        line = label + ' ' + ('—' if val is None else format(val, fmt)+('%' if i == 2 else ''))
        if old and val is not None and old[i] is not None:
            diff = val-old[i]
            note = ' п. п.' if i == 2 else ''
            if i == 3 and diff:
                note = ', лучше' if diff < 0 else ', хуже'
            line += ' ('+format(diff, '+'+fmt)+note+')'
        result.append(line)
    return '\n'.join(result), end


def clean(text):
    if re.search(r'@|\d{7}|https?://|www\.', text, re.I):
        return '[скрыто]'
    return ' '.join(text.split())[:55]


def leaders(queries, pages, old):
    result = []
    top = sorted(queries, key=lambda x: -queries[x][0])[:3]
    if top:
        result.append('Запросы по показам — '+', '.join(f'{clean(q)} ({queries[q][0]:.0f})' for q in top))
    if pages:
        best = max(pages, key=lambda x: pages[x][0])
        result.append(f'Больше всего показов — {clean(best)} ({pages[best][0]:.0f})')
        changes = {p: pages[p][1]-old[p][1] for p in pages.keys() & old.keys()}
        for fun, sign in ((max, 1), (min, -1)):
            if changes:
                key = fun(changes, key=changes.get)
                if changes[key]*sign > 0:
                    result.append(f'{clean(key)} · клики {changes[key]:+.0f}')
        for name, prefix in [('Исследования','/research'), ('Направления','/destinations'), ('Подборки','/collections')]:
            values = [v for k, v in pages.items() if k.startswith(prefix)]
            if values:
                result.append(f'{name} · {sum(v[0] for v in values):.0f} показов, {sum(v[1] for v in values):.0f} кликов')
    weak = [q for q, (n, c) in queries.items() if n >= 20 and c/n < 0.02]
    if weak:
        result.append('Проверить сниппет при CTR ниже 2% — '+clean(max(weak,key=lambda q: queries[q][0])))
    return '\n'.join(result)


def y_rows(rows, days):
    result = {}
    for item in rows:
        key = item['text_indicator']['value'].removeprefix('https://motrip.ru')
        values = [v for v in item['statistics'] if v['date'][:10] in days and v.get('value') is not None]
        if all(any(v['field'] == f for v in values) for f in ('CLICKS', 'IMPRESSIONS')):
            result[key] = tuple(sum(v['value'] for v in values if v['field']==field)
                                for field in ('IMPRESSIONS','CLICKS'))
    return result


def y_report(today):
    base, h = yandex()
    def get(path, **kw):
        return fetch(base+path, headers=h, **kw)
    host = get('')
    if not host['verified'] or host['host_id'] != 'https:motrip.ru:443':
        raise PermissionError()
    maps = get('/sitemaps')['sitemaps']
    sm = next((x for x in maps if x.get('sitemap_url')==SITE+'sitemap.xml'), {})
    lines = ['Sitemap · '+str(sm.get('status') or ('в списке' if sm else 'пока нет в ответе API'))]
    if host.get('host_data_status') == 'NOT_LOADED':
        lines.append('Вебмастер ещё загружает данные сайта. Статистика и индекс пока недоступны.')
        return '\n'.join(lines)
    summary = get('/summary')
    lines.append(f"В поиске по сайту — {summary['searchable_pages_count']} стр.")
    problems = summary.get('site_problems', {})
    if problems.get('FATAL') or problems.get('CRITICAL'):
        lines.append('Проверить критические ошибки в диагностике Вебмастера.')
    fields = ['TOTAL_SHOWS','TOTAL_CLICKS','AVG_SHOW_POSITION']
    history = get('/search-queries/all/history', params=dict(query_indicator=fields,
                  date_from=str(today-30*DAY),date_to=str(today-DAY)))['indicators']
    shows, clicks, positions = [{r['date'][:10]:r['value'] for r in history.get(k,[]) if r.get('value') is not None}
                                for k in fields]
    data = {d:(shows[d],clicks[d],positions.get(d)) for d in shows.keys() & clicks.keys()}
    text, end = describe(data, today)
    lines.append(text)
    if end:
        def rows(kind):
            payload = dict(offset=0,limit=100,device_type_indicator='ALL',
                           search_location='WEB_LOCATION',text_indicator=kind)
            return get('/query-analytics/list',json=payload)['text_indicator_to_statistics']
        pages = rows('URL')
        lines.append(leaders(y_rows(rows('QUERY'),window(end)), y_rows(pages,window(end)),
                             y_rows(pages,window(end,1)) if all(d in data for d in window(end,1)+window(end)) else {}))
    return '\n'.join(lines)


def g_report(today, urls):
    h = google()
    try:
        site = fetch(GBASE,headers=h)
    except requests.HTTPError as error:
        if error.response.status_code == 404:
            raise PermissionError() from error
        raise
    if site.get('siteUrl') != SITE or site.get('permissionLevel') not in ('siteRestrictedUser','siteFullUser','siteOwner'):
        raise PermissionError()
    def query(dim, start, end):
        body = dict(startDate=str(start),endDate=str(end),dimensions=[dim],type='web',dataState='final',rowLimit=1000)
        return fetch(GBASE+'/searchAnalytics/query',headers=h,json=body).get('rows',[])
    rows = query('date',today-30*DAY,today-DAY)
    data = {r['keys'][0]:(r['impressions'],r['clicks'],r.get('position')) for r in rows}
    text, end = describe(data,today)
    lines = [text]
    if end:
        def details(dim, week=0):
            days = window(end,week)
            rows = query(dim,days[0],days[-1])
            return {r['keys'][0].removeprefix('https://motrip.ru'):(r['impressions'],r['clicks']) for r in rows}
        prior = details('page',1) if all(d in data for d in window(end,1)+window(end)) else {}
        lines.append(leaders(details('query'),details('page'),prior))
    try:
        maps = fetch(GBASE+'/sitemaps',headers=h).get('sitemap',[])
        sm = next((s for s in maps if s['path']==SITE+'sitemap.xml'),None)
        lines.append('Sitemap · '+('нет в API' if not sm else
                     'обрабатывается' if sm.get('isPending') else 'ошибок '+str(sm.get('errors','н/д'))))
    except requests.RequestException:
        lines.append('Sitemap · статус Google недоступен')
    indexed, missing, unknown = [], [], []
    for u in urls[:30]:
        try:
            response = fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
                             headers=h, json={'siteUrl':SITE,'inspectionUrl':u,'languageCode':'ru-RU'})
            result = response['inspectionResult']['indexStatusResult']
            verdict = result.get('verdict')
            if verdict == 'PASS':
                indexed.append(u)
            elif verdict in ('FAIL','NEUTRAL'):
                missing.append(u)
            else:
                unknown.append(u)
        except (requests.RequestException,KeyError):
            unknown.append(u)
    if urls and len(unknown) == len(urls[:30]):
        lines.append('Не удалось получить статусы URL. Проверьте разрешения Search Console.')
    elif urls:
        lines.append(f'В индексе по карте — {len(indexed)} из {len(urls[:30])}. Без ответа — {len(unknown)}.')
    if missing:
        lines.append('Вне индекса, проверить — '+', '.join(clean(u[len(SITE)-1:]) for u in missing[:3]))
    return '\n'.join(lines)


def report(now, urls):
    parts, errors = [], []
    for name, run in [('Яндекс', lambda:y_report(now.date())),
                      ('Google', lambda:g_report(now.astimezone(ZoneInfo('America/Los_Angeles')).date(),urls))]:
        try:
            text = run()
        except Exception as exc:
            code = getattr(getattr(exc,'response',None),'status_code',None)
            text = 'Нет ответа API · '+(f'HTTP {code}' if code else type(exc).__name__)
            if isinstance(exc, PermissionError):
                text = 'Нет доступа к ресурсу https://motrip.ru/. Проверьте права.'
            errors.append(name)
        parts.append(name+'\n'+text[:1200])
    if errors:
        parts.append('Проверить подключение — '+', '.join(errors))
    parts.append('https://webmaster.yandex.ru/site/https:motrip.ru:443/efficiency/statistics/\n'
                 'https://search.google.com/search-console/performance/search-analytics?resource_id='+quote(SITE,safe=''))
    return '\n\n'.join(parts), errors
