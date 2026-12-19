import {moscow,expire} from './dates.mjs'
const closed=new Set(['Отправлено','Сверить канал','Устарело','Отложено'])
export const dateKey=now=>moscow(now).slice(0,10)
export const short=d=>d.slice(5).split('-').reverse().join('.')
export function plan(items,state,now){
 const available=items.filter(p=>p.kind&&!closed.has(state.posts[p.id]?.status))
 const slots={},days=Array.from({length:7},(_,i)=>dateKey(now+i*expire))
 const used=new Set()
 for(const day of days){
   const id=state.plan?.[day]
   if(!used.has(id)&&available.some(p=>p.id===id)){slots[day]=id;used.add(id)}
 }
 const kinds=['guide','poll','game','budget','hotel','putesha','story']
 for(const day of days){
   if(slots[day])continue
   const prefer=kinds[(new Date(day).getUTCDay()+3)%7]
   const left=available.filter(p=>!used.has(p.id))
   const next=left.find(p=>p.kind===prefer)||left.find(p=>p.kind!=='poll')||left[0]
   if(next){slots[day]=next.id;used.add(next.id)}
 }
 return days.map(day=>[day,slots[day]]).filter(([,id])=>id)
}
export function custom(text,channel,id){
 const value=text.trim()
 if(!value||value.length>3900)return null
 return {id,title:Array.from(value.split('\n')[0]).slice(0,30).join(''),kind:'author',method:'sendMessage',body:{chat_id:channel,text:value}}
}
const cities={Hurghada:'Хургада',Antalya:'Анталья',Dubai:'Дубай'}
function cohort(history,now,channel,pair){
 const day=dateKey(now),groups=new Map()
 for(const [key,price] of Object.entries(history[day]||{})){
   const [from,country,city,start,end,id,stars,type,a,k,age,board]=JSON.parse(key)
   if(from!=='Moscow'||!Object.hasOwn(cities,city)||stars!==5||type!=='package'||a!==2||k!==(pair?0:1)||age!==(pair?null:7)||board!=='AI'||
    !Number.isSafeInteger(price)||price<=0||start<=day||Date.parse(end)-Date.parse(start)!==7*expire)continue
   if(!groups.has(start))groups.set(start,new Map())
   const set=groups.get(start)
   if(!set.has(city))set.set(city,new Map())
   set.get(city).set(id,price)
 }
 const candidates=[...groups].map(([start,set])=>[start,[...set].filter(([,h])=>h.size>=6)])
 .sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b))
 const [start,rows]=candidates[0]||[]
 if(!rows?.length)return null
 const lines=rows.map(([city,h])=>{
   const prices=[...h.values()].sort((a,b)=>a-b),mid=Math.floor(prices.length/2)
   const median=Math.round((prices[mid]+prices[Math.floor((prices.length-1)/2)])/2)
   return {median,label:cities[city]+' — '+median.toLocaleString('ru-RU')+' ₽ · отелей в выборке '+h.size}
 }).sort((a,b)=>a.median-b.median)
 const text=['📊 Сколько стоит неделя в отеле 5★ '+(pair?'на двоих?':'на троих?'),
 'Вылет из Москвы '+start.split('-').reverse().join('.')+', 7 ночей. '+(pair?'Двое взрослых':'Двое взрослых и ребёнок 7 лет')+'. Включены перелёт, проживание и питание «всё включено».',
 lines.map(x=>x.label).join('\n'),
 'Как читать цифры? Для каждого отеля взяли минимальную цену тура и нашли середину ценового ряда по направлению. Это ориентир для бюджета поездки.',
 'Срез поиска за '+day.split('-').reverse().join('.')+'. Цены и наличие могут измениться.'].join('\n\n')
 return {id:'pulse'+day.replaceAll('-',''),title:'📊 Цены на неделю отдыха',snapshot:day,method:'sendMessage',body:{chat_id:channel,text}}
}
export function pulse(history,now,channel){
 const pair=cohort(history,now,channel,true)
 const family=cohort(history,now,channel,false)
 if(!pair)return family
 if(family)pair.body.text+='\n\n'+family.body.text
 return pair
}
