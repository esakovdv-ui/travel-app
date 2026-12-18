"""Opt-in weekly request budget. Each attempt reserved before network I/O."""
import json, re, os, time
from pathlib import Path
from urllib.parse import urlsplit
import requests

LIMIT = 10000  # kopecks, including VAT, tariff 2026-12-18
PRICES = {'wordstat/topRequests':2, 'gen/search':508}
ROOT = 'https://searchapi.api.cloud.yandex.net/v2/'


def reserve(state, today, kind, i):
    path = state / ('budget-'+today.strftime('%Y-%m')+'.json')
    ledger = json.loads(path.read_text()) if path.exists() else {}
    key = f'{today.isoformat()}:{kind}:{i}'
    if key in ledger or sum(ledger.values()) + PRICES[kind] > LIMIT:
        return False
    ledger[key] = PRICES[kind]
    temp = path.with_suffix('.tmp')
    with temp.open('w') as stream:
        json.dump(ledger,stream)
        stream.flush()
        os.fsync(stream.fileno())
    temp.replace(path)
    return True


def measure(state, cfg, feed, today):
    if not cfg.is_file() or today.weekday()!=4:
        return
    config = json.loads(cfg.read_text())
    if config.get('enabled') is not True:
        return
    def ask(kind, i, **data):
        if not reserve(state,today,kind,i):
            raise ValueError('Limit')
        r = requests.post(ROOT+kind,headers={'Authorization':'Api-Key '+config['key']},
                          json=dict(data,folderId=config['folder']),allow_redirects=False,timeout=22)
        r.raise_for_status()
        return r.json()
    for name in ['demand','geo']:
        try:
            rows = []
            limit = 10 if name=='demand' else 3
            for i,(query,*_) in enumerate(feed[name]['rows'][:limit]):
                if name=='demand':
                    result = ask('wordstat/topRequests',i,phrase=query,regions=['225'],numPhrases='1',devices=['DEVICE_ALL'])
                    rows.append([query,int(result['totalCount'])])
                    time.sleep(1.05)
                else:
                    result = ask('gen/search',i,messages=[dict(content=query,role='ROLE_USER')])
                    answer = result['message']['content'].strip()
                    if not answer or result.get('isAnswerRejected'):
                        raise ValueError('Empty answer')
                    sites = list(dict.fromkeys(urlsplit(x['url']).hostname for x in result.get('sources',[]) if x.get('used')))
                    found = any(x=='motrip.ru' or x.endswith('.motrip.ru') for x in sites)
                    found |= bool(re.search(r'\bmotrip\b|\bмои\s+путешествия\b',answer,re.I))
                    rows.append([query,found,sites[:5]])
            stamp = today.strftime('%d.%m.%Y')
            entry = dict(rows=rows,auto=True)
            if name=='demand':
                entry.update(period='30 дней · замер '+stamp)
            else:
                entry.update(date=stamp,engine='Яндекс · генеративный поиск API')
            path = state/(name+'.json')
            temp = path.with_suffix('.tmp')
            temp.write_text(json.dumps(entry))
            temp.replace(path)
            feed[name]=entry
        except Exception as exc:
            print(name,type(exc).__name__)
