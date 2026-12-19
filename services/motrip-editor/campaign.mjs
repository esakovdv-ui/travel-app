import {hotelURL,gallery} from './gallery.mjs'
import {photoURLs,makeSlide,story} from './card.mjs'
import {moscow,expire} from './dates.mjs'
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const fmt=s=>s.split('-').reverse().join('.')
const offers={
 sochi:{city:'Sochi',id:9019933,name:'Сочи',hotel:'Сочи Парк Отель',plans:['BB','HB'],labels:['С завтраками','Завтраки и ужины'],
 lead:'С утра — гулять у моря, вечером — плавать под открытым небом. В «Сочи Парк Отеле» два бассейна с подогревом. Отель указывает температуру воды от +28 до +30 °C.',
 tip:'Планируете ужинать в отеле? Разница между тарифами за оба вечера',lines:[['Зимой у моря','Днём — на прогулку','Вечером — в тёплый бассейн'],['Под открытым небом','Два бассейна с подогревом','Температура воды +28…+30 °C'],['Планы на вечер','Завтраки или полупансион?','Во второй вариант входит ужин']]},
 spb:{city:'Saint Petersburg',id:9092753,name:'Петербург',hotel:'ARTSTUDIO Nevsky',plans:['RO','BB'],labels:['Без питания','С завтраками'],
 lead:'Утром — кофе и выпечка по дороге на Невский, днём — Музей Фаберже и прогулка вдоль Фонтанки. Для такого плана мы бы выбрали номер без питания.',
 tip:'Если хочется завтракать в отеле, разница за два утра на двоих',lines:[['Зимний Петербург','Неспешные выходные','с прогулкой по Невскому'],['Куда сходить','От Аничкова моста','к Музею Фаберже на Фонтанке'],['Где завтракать?','В отеле или в городе?','Сравните оба тарифа за всю поездку']]}
}
export async function campaign(key,start,channel){
 const c=offers[key],end=new Date(Date.parse(start)+2*expire).toISOString().slice(0,10)
 const params=new URLSearchParams({toCountry:'RU',toCity:c.city,adults:2,startDateFrom:fmt(start),startDateTill:fmt(start),endDateFrom:fmt(end),endDateTill:fmt(end),searchType:'hotel'})
 const get=async url=>{
  const r=await fetch(url,{signal:AbortSignal.timeout(55000),redirect:'error',cache:'no-store'})
  if(!r.ok)throw Error('Search')
  return r
 }
 const j=await (await get('https://motrip.ru/api/search?'+params)).json()
 if(!j.complete||j.search_type!=='hotel')throw Error('Incomplete')
 const row=j.hotels.find(r=>r.hotel.id===c.id&&r.min_price_start_date===start&&r.min_price_nights===2&&r.surcharge===0&&['lots','few','medium','enough'].includes(r.availability?.hotel))
 if(!row)return null
 const prices=c.plans.map(k=>row.pansion_prices?.[k])
 if(!prices.every(n=>Number.isSafeInteger(n)&&n>0)||prices[1]<prices[0])return null
 const now=Date.now(),stamp=moscow(now).slice(0,10),id='sale'+key+now
 const h=row.hotel,d={id:c.id,link:h.link,q:{stay:true,pair:true,start},photos:photoURLs(h)}
 const url=hotelURL(d,id).replace('dates_test','editor')
 const pics=gallery(await (await get(url)).text(),d,key==="spb"?[2827719,2827741,2827738,2827757]:[])
 const text=[c.name+' на двоих от '+money(prices[0])+' · '+fmt(start).slice(0,5)+'–'+fmt(end),
 c.lead,c.hotel+' '+h.stars+'★ · две ночи для двух взрослых\n'+prices.map((v,i)=>c.labels[i]+' — от '+money(v)).join('\n'),
 c.tip+' — '+money(prices[1]-prices[0])+'.',
 'Цены на '+fmt(stamp)+'. Сравнили минимальные тарифы. Номера и условия отмены могут отличаться. Дорога отдельно. Цены и наличие меняются.',
 'Выбрать номер и забронировать'].join('\n\n')
 const label=text.split('\n').at(-1)
 return {id,created:now,until:Math.min(now+expire,Date.parse(start+'T00:00:00+03:00')),title:c.name+' · от '+money(prices[0]),ai:true,
 sale:{key,start,prices,link:h.link,photos:[...new Set((key==="sochi"?[pics[1],pics[0],d.photos[0],...pics]:pics).filter(Boolean))]},method:'sendMessage',
 body:{chat_id:channel,text,entities:[{type:'text_link',url,offset:text.length-label.length,length:label.length}]}}
}
export async function art(p,vertical=false){
 const {key,photos}=p.sale,c=offers[key],images=[]
 for(const url of vertical&&key==="sochi"?[photos[2],photos[0],photos[1]]:photos){
  try{images.push(vertical?await story(c.id,url,c.lines[images.length],images.length,c.hotel):await makeSlide(c.id,url))}catch{continue}
  if(images.length===(vertical?3:1))return images
 }
 throw Error('Photos')
}
export function sameSale(a,b){
 return !!b&&a.key===b.key&&a.start===b.start&&a.link===b.link&&JSON.stringify(a.prices)===JSON.stringify(b.prices)
}
export function weekend(now){
 const t=new Date(moscow(now).slice(0,10))
 return new Date(+t+(7+(5-t.getUTCDay()+7)%7)*expire).toISOString().slice(0,10)
}
