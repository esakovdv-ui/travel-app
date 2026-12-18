"""Public search performance only. No account IDs or exception text in output."""
import datetime as dt
from collections import defaultdict
from requests import HTTPError
from motrip_search import fetch, google, yandex, GBASE, SITE, DAY


def weighted_queries(items, dates):
    out = []
    for item in items:
        by_day = defaultdict(dict)
        for stat in item['statistics']:
            date = stat['date'][:10]
            if date in dates and stat.get('value') is not None:
                by_day[date][stat['field']] = stat['value']
        valid = [r for r in by_day.values() if r.get('IMPRESSIONS', 0) > 0]
        if not valid or not all(r.get('POSITION', 0) > 0 for r in valid):
            continue
        count = sum(r['IMPRESSIONS'] for r in valid)
        pos = sum(r['IMPRESSIONS'] * r['POSITION'] for r in valid) / count
        out.append([item['text_indicator']['value'][:180], pos, count])
    return out


def series(days, query):
    if not days:
        return {'status': 'Статистика ещё не накоплена'}
    end = dt.date.fromisoformat(max(days))
    dates = [(end - DAY*i).isoformat() for i in range(13, -1, -1)]
    report = dict(status='Данные по ' + end.strftime('%d.%m'), dates=dates,
                  values=[days.get(d) for d in dates], queries=[])
    try:
        report['queries'] = sorted(query(dates[7:]), key=lambda r:-r[2])
    except Exception:
        report['queryError'] = True
    return report


def webmaster(today):
    base, h = yandex()
    host = fetch(base, headers=h)
    if host.get('host_data_status') == 'NOT_LOADED':
        return {'status':'Яндекс загружает данные'}
    fields = ['TOTAL_SHOWS','TOTAL_CLICKS']
    log = fetch(base+'/search-queries/all/history', headers=h, params=dict(
        query_indicator=fields,date_from=str(today-30*DAY),date_to=str(today-DAY)))['indicators']
    views, clicks = [{r['date'][:10]:r['value'] for r in log.get(k,[]) if r.get('value') is not None} for k in fields]
    def queries(dates):
        payload = dict(offset=0,limit=100,device_type_indicator='ALL',
                       search_location='WEB_LOCATION',text_indicator='QUERY')
        items = fetch(base+'/query-analytics/list',headers=h,json=payload)['text_indicator_to_statistics']
        return weighted_queries(items,dates)
    return series({d:[views[d],clicks[d]] for d in views.keys() & clicks.keys()},queries)


def console(today):
    h = google()
    site = fetch(GBASE,headers=h)
    if site.get('siteUrl') != SITE or site.get('permissionLevel') not in ('siteRestrictedUser','siteFullUser','siteOwner'):
        raise PermissionError()
    def rows(dim,start,end):
        return fetch(GBASE+'/searchAnalytics/query',headers=h,json=dict(
            startDate=start,endDate=end,dimensions=[dim],type='web',dataState='final',rowLimit=1000)).get('rows',[])
    days = {r['keys'][0]:[r['impressions'],r['clicks']] for r in rows('date',str(today-30*DAY),str(today-DAY))}
    return series(days,lambda dates:[[r['keys'][0][:180],r['position'],r['impressions']]
                  for r in rows('query',dates[0],dates[-1]) if r.get('position',0)>0])


def collect(today, prior):
    result = {}
    for key,method in [('ya',webmaster),('gg',console)]:
        try:
            result[key] = method(today)
            continue
        except HTTPError as e:
            status = 'Нет доступа к API' if e.response.status_code in (401,403,404) else 'Ошибка API'
        except PermissionError:
            status = 'Нет доступа к API'
        except Exception:
            status = 'Источник недоступен'
        old = prior.get(key,{})
        result[key] = dict(old,status=status) if old.get('dates') else dict(status=status)
    return result
