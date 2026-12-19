import {hotelURL} from './gallery.mjs'
import {eligible,compare,trend} from './history.mjs'
import {expire,moscow} from './dates.mjs'
export {expire,moscow,searches} from './dates.mjs'
const format = date => date.split('-').reverse().join('.')
const money = x => x.toLocaleString('ru-RU') + ' ₽'
function params(q) {
  return new URLSearchParams({
    toCountry:q.country,toCity:q.city,startDateFrom:format(q.start),startDateTill:format(q.start),
    endDateFrom:format(q.end),endDateTill:format(q.end),adults:'2',...(q.pair?{}:{kids:'1',kidsAges:'7'}),
    fromCity:'Moscow',searchType:'package'
  })
}
export async function search(q,all=false) {
  const res = await fetch('https://motrip.ru/api/search?'+params(q), {
    signal:AbortSignal.timeout(55000), redirect:'error',cache:'no-store'
  })
  if (!res.ok) throw Error('Search failed')
  return rank(q,await res.json(),all)
}

export function rank(q,data,all=false) {
  if (data.complete!==true || data.search_type!=='package' || !Array.isArray(data.hotels))
    throw Error('Incomplete results')
  const groups = new Map()
  for (const row of data.hotels) {
    const h = row.hotel, price = row.pansion_prices?.AI
    if (!h?.name || !h.city || !Number.isSafeInteger(h.id) || ![4,5].includes(h.stars) ||
        !(h.rating>=8 && h.rating<=10 && h.reviews_count>=20) ||
        row.min_price_nights!==7 || row.min_price_start_date!==q.start ||
        !Number.isSafeInteger(price) || price<=0 || row.surcharge ||
        !['lots','few','enough'].includes(row.availability?.flight) ||
        !['n/a','lots','few','enough'].includes(row.availability?.hotel)) continue
    const key = JSON.stringify([h.city,h.stars])
    if (!groups.has(key)) groups.set(key,new Map())
    const group = groups.get(key)
    if (!group.has(h.id) || group.get(h.id).price>price)
      group.set(h.id,{id:h.id,hotel:h.name,city:h.city,stars:h.stars,rating:h.rating,
        reviews:h.reviews_count,price,q,link:h.link,images:h.images||[]})
  }
  const found = []
  for (const group of groups.values()) {
    const rows = [...group.values()].sort((a,b)=>a.price-b.price)
    const n = rows.length
    if (!all && n<6) continue
    const median = (rows[Math.floor(n/2)].price+rows[Math.floor((n-1)/2)].price)/2
    for (const row of rows) {
      const percent = Math.floor(100*(median-row.price)/median)
      if (all || percent>=10) found.push({...row,median,n,percent})
    }
  }
  return found.sort((a,b)=>b.percent-a.percent || b.rating-a.rating || a.price-b.price)
}

export function pick(rows,history,now) {
  return rows.filter(x=>!history.some(y=>y.deal.id===x.id && now-y.created<7*expire))
    .sort(compare)[0]
}
export function draft(deal,now,channel) {
  const {q,hotel,stars,rating,reviews,city,price,percent,n,median}=deal
  const stamp=moscow(now)
  const id='tour'+stamp.slice(0,10).replaceAll('-','')
  const url=hotelURL(deal,id)
  const change=deal.changes?.filter(x=>x.pct>=5).sort((a,b)=>b.pct-a.pct)[0]
  const detail=change?'Минимальная цена на эти даты снизилась на '+money(change.delta)+' за '+change.days+' дней. Сравниваем предложения отеля с тем же питанием и составом гостей. Номер и рейс могут отличаться.':''
  const label='Посмотреть отель и цены на эти даты →'
  const text=[
    '✈️ '+q.name+' · '+city.replace(' (город)','')+' · от '+money(price)+(q.pair?' на двоих':' на троих'),
    hotel+' '+stars+'★\nРейтинг '+rating.toLocaleString('ru-RU')+' из 10 · отзывов '+reviews,
    'Вылет из Москвы '+format(q.start)+' · 7 ночей\n'+(q.pair?'Двое взрослых':'Двое взрослых и ребёнок 7 лет')+'\nПерелёт и проживание, питание «всё включено».',
    detail,
    'Цена на '+format(stamp.slice(0,10))+' в '+stamp.slice(11,16)+' мск. На странице отеля выберите «всё включено». Перед оплатой проверьте наличие, багаж и итоговую стоимость.',label
  ].filter(Boolean).join('\n\n')
  const note='На согласование · '+(percent?percent+'% ниже медианы':'На уровне медианы')+' ('+money(median)+', отелей '+n+'). Наличие не подтверждено.\n'+(trend(deal)||'История цен на эти даты пока собирается.')
  return {id,created:now,deal,note,method:'sendMessage',body:{chat_id:channel,text,entities:[{type:'text_link',offset:text.length-label.length,length:label.length,url}],
    reply_markup:{inline_keyboard:[[{text:'Проверить цены на эти даты',url}]]}}}
}
export function valid(p,rows,now) {
  return now-p.created<expire && rows.some(r=>eligible({...r,changes:p.deal.changes}) && r.n>=6 && !!r.q.pair===!!p.deal.q.pair && r.id===p.deal.id && r.price===p.deal.price &&
    (!p.deal.link||p.deal.link===r.link) && r.stars===p.deal.stars && r.city===p.deal.city && r.hotel===p.deal.hotel)
}
