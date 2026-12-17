import {createHash} from 'node:crypto'
import {expire as day,moscow} from './dates.mjs'
import {hotelURL} from './gallery.mjs'

export const cities={
 spb:['Saint Petersburg','Санкт-Петербург','Вечером пройдитесь по Невскому до Аничкова моста. На следующий день загляните в Музей Фаберже на Фонтанке и оставьте время на прогулку по набережной.','https://fabergemuseum.ru/posetitelyam/rezhim-rabotyi'],
 kazan:['Kazan','Казань','Начните с Казанского кремля, а на второй день оставьте Старо-Татарскую слободу. Выберите отель так, чтобы от него было удобно добраться до обоих мест.','https://kazan-kremlin.ru/'],
 sochi:['Sochi','Сочи','В первый день прогуляйтесь у морского порта, а на второй запланируйте Дендрарий. Перед бронированием посмотрите, сколько займёт дорога от отеля.','https://npsochi.ru/mesta/turisticheskie-obekty-natparka/park-dendrariy/']
}
const iso=t=>new Date(t).toISOString().slice(0,10)
const shift=(date,n)=>iso(Date.parse(date)+n*day)
const date=d=>d.split('-').reverse().join('.')
const money=x=>x.toLocaleString('ru-RU')+' ₽'
const period=d=>date(d).slice(0,5)+'–'+date(shift(d,2))
export function monday(now){
 const t=Date.parse(moscow(now).slice(0,10))+2*day
 return iso(t+(8-new Date(t).getUTCDay())%7*day)
}
function relevant(city,place){
 if(city==='spb')return / район$|^Санкт-Петербург$/.test(place)
 if(city==='kazan')return /^(Вахитовский|Ново-Савиновский|Приволжский|Советский|Кировский|Московский|Авиастроительный) район$/.test(place)||place==='Казань'
 return place==='Сочи'||place==='Сочи - Центр'
}
export function normalize(data,city,start){
 if(!Object.hasOwn(cities,city)||data.complete!==true||data.search_type!=='hotel'||!Array.isArray(data.hotels))throw Error('Incomplete hotel search')
 const found=new Map()
 for(const r of data.hotels){
   const h=r.hotel,policy=r.cancellation_policy?.kind,price=r.min_price
   if(!h?.name||!Number.isSafeInteger(h.id)||!relevant(city,h.city)||![4,5].includes(h.stars)||
   !(h.rating>=8&&h.rating<=10&&h.reviews_count>=20)||r.min_price_start_date!==start||
   !Number.isSafeInteger(price)||price<=0||price!==r.pansion_prices?.RO||r.surcharge!==0||
   r.min_price_nights!==2||!r.bundle_id?.endsWith('-RO')||!policy||!['lots','medium','enough','few'].includes(r.availability?.hotel))continue
   const item={id:h.id,hotel:h.name,city:h.city,link:h.link,rating:h.rating,stars:h.stars,price,policy,bundle:r.bundle_id,
    images:h.images,q:{city,name:cities[city][1],start,end:shift(start,2),pair:true,stay:true}}
   try{hotelURL(item,'check')}catch{continue}
   if(!found.has(h.id)||found.get(h.id).price>price)found.set(h.id,item)
 }
 return found
}
async function load(city,start){
 const a=date(start),b=date(shift(start,2))
 const params=new URLSearchParams({toCountry:'RU',toCity:cities[city][0],adults:'2',searchType:'hotel',
  startDateFrom:a,startDateTill:a,endDateFrom:b,endDateTill:b})
 const r=await fetch('https://motrip.ru/api/search?'+params,{signal:AbortSignal.timeout(55000),redirect:'error',cache:'no-store'})
 if(!r.ok)throw Error('Hotel search failed')
 return normalize(await r.json(),city,start)
}
export function match(a,b){
 const rows=[]
 for(const x of a.values()){
   const y=b.get(x.id)
   if(!y||['hotel','city','stars','link','policy','bundle'].some(k=>x[k]!==y[k])||
    x.q.city!==y.q.city||shift(x.q.start,4)!==y.q.start||100*x.price>85*y.price)continue
   rows.push({...x,other:y.price,second:y.q.start})
 }
 return rows.sort((a,b)=>a.price/b.other-b.price/a.other||a.price-b.price)
}
export async function offers(city,start){
 if(!Object.hasOwn(cities,city))throw Error('Unknown city')
 return match(...await Promise.all([load(city,start),load(city,shift(start,4))]))
}
export function fingerprint(d){
 return createHash('sha256').update(JSON.stringify([d.id,d.hotel,d.stars,d.city,d.rating,d.link,d.q.start,d.second,d.price,d.other,d.bundle,d.policy])).digest('hex').slice(0,16)
}
export function comparison(d,now,channel){
 const id='dates'+fingerprint(d),delta=d.other-d.price
 const [,place,idea,source]=cities[d.q.city]
 const alternatives=[hotelURL(d,id),hotelURL({...d,q:{...d.q,start:d.second}},id+'b')]
 const stamp=moscow(now)
 const intro=place+' · если заехать в понедельник, на двух ночах можно сэкономить '+money(delta)+'.'
 const text=[intro,d.hotel+' '+d.stars+'★ · за двоих без питания',
 'Пн–ср · '+period(d.q.start)+' — от '+money(d.price)+'\nПт–вс · '+period(d.second)+' — от '+money(d.other),
 idea,'Сравните и дорогу на двоих. Если билеты на будни дороже на '+money(delta)+' или больше, экономия на проживании исчезнет.',
 'Мои путешествия · '+date(stamp.slice(0,10))+' в '+stamp.slice(11,16)+' мск. Сравнили минимумы на разные даты. Номера и условия отмены могут отличаться. Дорога и досуг оплачиваются отдельно.',
 'Проверить будни   ·   Проверить выходные'].join('\n\n')
 const entities=['Проверить будни','Проверить выходные'].map((label,i)=>({type:'text_link',offset:text.lastIndexOf(label),length:label.length,url:alternatives[i]}))
 const buttons=entities.map((e,i)=>({text:i?'Пт–вс':'Пн–ср',url:e.url}))
 return {id,window:true,deal:d,created:now,until:Math.min(now+day,Date.parse(d.q.start+'T00:00:00+03:00')),
 title:place+' · '+d.hotel+' · '+money(delta)+' разницы',
 note:'Проверьте оба тарифа, номер, доплаты и отмену. Вариант прогулки — '+source+'\nБот повторно сверит обе цены перед отправкой. Это сравнение дат, не акция.',
 body:{text,entities,chat_id:channel,reply_markup:{inline_keyboard:[buttons]}}}
}
export function maxCopy(p){
 let text=p.body.text
 for(const e of p.body.entities.slice().reverse()){
  const u=new URL(e.url);u.searchParams.set('utm_source','max')
  text=text.slice(0,e.offset+e.length)+'\n'+u.href+text.slice(e.offset+e.length)
 }
 return text.replaceAll('   ·   Проверить выходные','\n\nПроверить выходные')
}
export function shortlist(rows,curated=[]){
 const sorted=rows.slice().sort((a,b)=>a.price-b.price)
 if(!sorted.length)return []
 const value=sorted[0],mid=sorted[Math.floor(sorted.length/2)].price
 const balanced=sorted.find(x=>curated.includes(x.id)&&x!==value&&x.price<=mid)||sorted.filter(x=>x.price<=mid&&x.rating>=8.5&&x!==value)
 .sort((a,b)=>a.price/b.other-b.price/a.other)[0]
 const luxury=sorted.filter(x=>x.stars===5&&x!==value&&x!==balanced).sort((a,b)=>b.rating-a.rating)[0]
 return [...new Set([value,balanced,luxury,...sorted].filter(Boolean))].slice(0,3)
}
export function unchanged(p,rows,now){
 return p.window&&now<p.until&&rows.some(d=>'dates'+fingerprint(d)===p.id)
}
export function roundup(items,channel){
 if(items.length<2||new Set(items.map(p=>p.deal.id)).size!==items.length||
   items.some(p=>p.deal.q.start!==items[0].deal.q.start||p.deal.q.city!==items[0].deal.q.city))return null
 const {q,second}=items[0].deal
 const [,city,idea,source]=cities[q.city]
 const id='datesG'+createHash('sha256').update(items.map(p=>p.id).join()).digest('hex').slice(0,16)
 const entities=[]
 let text=city+' · в какие дни дешевле?\n\nДве ночи на двоих без питания. Сравнили будни ('+period(q.start)+') с выходными ('+period(second)+').'
 for(const {deal:d} of items){
   text+='\n\n'+d.hotel+' '+d.stars+'★ · '+d.city+'\n'
   for(const [which,start,price] of [['Будни',q.start,d.price],['Выходные',second,d.other]]){
     const label=which+' от '+money(price)
     const url=hotelURL({...d,q:{...q,start}},id+'_'+d.id+'_'+start)
     entities.push({type:'text_link',offset:text.length,length:label.length,url})
     text+=label+'\n'
   }
   text+='Разница '+money(d.other-d.price)
 }
 text+='\n\n'+idea+'\n\nЦены на '+date(moscow(items[0].created).slice(0,10))+'. Сравнили минимальные цены. Номера и условия отмены могут различаться. Дорогу и досуг считайте отдельно.'
 return {id,group:true,title:'Подборка · '+city,parts:items.map(p=>p.id),until:Math.min(...items.map(p=>p.until)),
  note:'Сверьте обе цены каждого отеля, номера и условия возврата. Маршрут — '+source+'\n\n—— Текст поста ——\n\n',
  method:'sendMessage',body:{chat_id:channel,text,entities,link_preview_options:{is_disabled:true}}}
}
