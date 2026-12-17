const day = 86400000
export const moscow = (now = Date.now()) => new Date(now + 3 * 3600000).toISOString()
const format = date => date.split('-').reverse().join('.')
const money = x => x.toLocaleString('ru-RU') + ' ₽'
export const expire = 24 * 3600000

export function searches(now) {
  const local = Date.parse(moscow(now).slice(0,10))
  const date = n => new Date(local + n * day).toISOString().slice(0,10)
  return [['EG','Hurghada','Египет'],['TR','Antalya','Турция'],['AE','Dubai','ОАЭ']]
    .map(([country,city,name]) => ({country,city,name,start:date(35),end:date(42)}))
}
function params(q) {
  return new URLSearchParams({
    toCountry:q.country,toCity:q.city,startDateFrom:format(q.start),startDateTill:format(q.start),
    endDateFrom:format(q.end),endDateTill:format(q.end),adults:'2',kids:'1',kidsAges:'7',
    fromCity:'Moscow',searchType:'package'
  })
}
export async function search(q) {
  const res = await fetch('https://motrip.ru/api/search?'+params(q), {
    signal:AbortSignal.timeout(55000), redirect:'error',cache:'no-store'
  })
  if (!res.ok) throw Error('Search failed')
  return rank(q,await res.json())
}

export function rank(q,data) {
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
        reviews:h.reviews_count,price,q})
  }
  const found = []
  for (const group of groups.values()) {
    const rows = [...group.values()].sort((a,b)=>a.price-b.price)
    const n = rows.length
    if (n<6) continue
    const median = (rows[Math.floor(n/2)].price+rows[Math.floor((n-1)/2)].price)/2
    for (const row of rows) {
      const percent = Math.floor(100*(median-row.price)/median)
      if (percent>=10) found.push({...row,median,n,percent})
    }
  }
  return found.sort((a,b)=>b.percent-a.percent || b.rating-a.rating || a.price-b.price)
}

export function pick(rows,history,now) {
  return rows.filter(x=>!history.some(y=>y.deal.id===x.id && now-y.created<7*day))
    .sort((a,b)=>b.percent-a.percent || b.rating-a.rating || a.price-b.price)[0]
}
export function draft(deal,now,channel) {
  const {q,hotel,stars,rating,reviews,city,price,percent,n,median}=deal
  const stamp=moscow(now)
  const id='tour'+stamp.slice(0,10).replaceAll('-','')
  const url='https://motrip.ru/tours?'+params(q)+'&utm_source=telegram&utm_medium=organic&utm_campaign=family&utm_content='+id
  const text=[
    '✈️ '+q.name+' · '+city+' · от '+money(price)+' на троих',
    hotel+' '+stars+'★\nРейтинг '+rating.toLocaleString('ru-RU')+' из 10 · отзывов '+reviews,
    'Вылет из Москвы '+format(q.start)+' · 7 ночей\nДвое взрослых и ребёнок 7 лет\nПерелёт и проживание, питание «всё включено».',
    'Цена на '+format(stamp.slice(0,10))+' в '+stamp.slice(11,16)+' мск. В результатах найдите отель по названию и выберите «всё включено». Перед оплатой проверьте наличие, багаж и итоговую стоимость.'
  ].join('\n\n')
  const note='На согласование · '+percent+'% ниже медианы ('+money(median)+'). Сравнение по '+n+' отелям в той же локации с теми же датами, составом, звёздами и питанием. Рейтинг от 8, минимум 20 отзывов. Это сравнение цен, не скидка. Наличие номера не подтверждено.\n\n—— Текст поста ——\n\n'
  return {id,created:now,deal,note,method:'sendMessage',body:{chat_id:channel,text,
    reply_markup:{inline_keyboard:[[{text:'Проверить цены на эти даты',url}]]}}}
}
export function valid(p,rows,now) {
  return now-p.created<expire && rows.some(r=>r.id===p.deal.id && r.price===p.deal.price &&
    r.stars===p.deal.stars && r.city===p.deal.city && r.hotel===p.deal.hotel)
}
