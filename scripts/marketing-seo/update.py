import signal
import os, sys, json, fcntl, tempfile, datetime as dt
from pathlib import Path
from zoneinfo import ZoneInfo
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE),str(HERE.parent)]
from scan import scan
from cloud_search import measure
from metrics import collect

STATE = Path('/var/lib/motrip-seo')
INDEX = Path('/var/www/marketing.motrip.ru/index.html')
BEG, END = '/*motrip-data*/','/*end-data*/'


def unpack(html):
    if html.count(BEG)!=1 or html.count(END)!=1:
        raise ValueError('Unknown cabinet version')
    prefix,rest = html.split(BEG)
    raw,suffix = rest.split(END)
    return prefix,json.loads(raw),suffix


def insert(html,feed):
    prefix,_,suffix = unpack(html)
    raw = json.dumps(feed,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<',r'\u003c')
    return prefix+BEG+raw+END+suffix


def snapshot(domain, previous, slot):
    def timeout(*_):
        raise TimeoutError()
    handler = signal.signal(signal.SIGALRM,timeout)
    signal.alarm(90)
    try:
        latest = scan('https://'+domain)
        slot['audits'] = [previous[-1] if previous else latest,latest]
    except Exception as exc:
        print(domain,type(exc).__name__,flush=True)
        if not previous:
            raise
        slot.update(audits=previous,stale=True,delay=isinstance(exc,TimeoutError) or 'Timeout' in type(exc).__name__)
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM,handler)


def refresh(index):
    current = index.read_text()
    _,old,_ = unpack(current)
    now = dt.datetime.now(ZoneInfo('Europe/Moscow'))
    feed = json.loads((HERE/'samples.json').read_text())
    for name in ['geo','demand']:
        extra = STATE/(name+'.json')
        if extra.exists():
            feed[name] = json.loads(extra.read_text())
    try:
        measure(STATE,HERE.parent/'search-cloud.json',feed,now.date())
    except Exception as exc:
        print('cloud',type(exc).__name__)
    snapshot('motrip.ru',old.get('audits',[]),feed)
    prior = old.get('online',{}).get('audits',[])
    if not prior:
        prior = [json.loads((HERE/'online-baseline.json').read_text())]*2
    snapshot('online.mosgortur.ru',prior,feed['online'])
    feed.update(time=now.isoformat(),search=collect(now.date(),old.get('search',{})))
    for slot, last in [(feed,old),(feed['online'],old.get('online',{}))]:
        slot['previous'] = {key:last[key] for key in ('search','geo') if key in last}
    result = insert(current,feed)
    if index.read_text()!=current:
        raise RuntimeError('Cabinet changed')
    with tempfile.NamedTemporaryFile(dir=index.parent,delete=False,mode='w') as stream:
        temp = Path(stream.name)
        stream.write(result)
        stream.flush()
        os.fsync(stream.fileno())
    temp.chmod(0o644)
    temp.replace(index)
    print(now.isoformat(),len(feed['audits'][-1]['rows']),feed.get('stale',False),
          [r['status'] for r in feed['search'].values()])


if __name__=='__main__':
    os.umask(0o077)
    with (STATE/'report.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        refresh(INDEX if len(sys.argv)==1 else Path(sys.argv[1]))
