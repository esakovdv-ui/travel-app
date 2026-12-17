import {expire,moscow,searches} from './dates.mjs'
const stamp=t=>moscow(t).slice(0,10)
export function targets(now){
 // One cohort per week, tracked for three weeks. Thursday is the first departure weekday.
 const daysSinceThursday=(new Date(stamp(now)).getUTCDay()+3)%7
 return [0,7,14].map(delta=>searches(now-(daysSinceThursday+delta)*expire))
}
export function identity(d){
 return JSON.stringify(['Moscow',d.q.country,d.q.city,d.q.start,d.q.end,d.id,d.stars,'package',2,d.q.pair?0:1,d.q.pair?null:7,'AI'])
}
export function record(history,rows,now){
 const today=stamp(now)
 const sample=history[today]??={}
 for(const date of Object.keys(history))if(date<stamp(now-14*expire))delete history[date]
 for(const d of rows){
   const key=identity(d)
   sample[key]??=d.price
   d.changes=[]
   for(const days of [7,14]){
     const date=stamp(now-days*expire)
     const old=history[date]?.[key]
     if(Number.isSafeInteger(old)&&old>0)
       d.changes.push({date,days,old,delta:old-d.price,pct:Math.floor(100*(old-d.price)/old)})
   }
 }
}
export function decline(d){
 return Math.max(0,...(d.changes||[]).map(x=>x.pct))
}
export function eligible(d){
 return d.percent>=10 || (d.percent>=0 && decline(d)>=5)
}
export function compare(a,b){
 return (decline(b)>=5?decline(b):0)-(decline(a)>=5?decline(a):0) ||
 b.percent-a.percent || b.rating-a.rating || a.price-b.price
}
export function trend(d){
 if(!d.changes?.length)return ''
 const money=x=>x.toLocaleString('ru-RU')+' ₽'
 return d.changes.map(c=>{
   const when=c.date.split('-').reverse().join('.')
   return when+' ('+c.days+' дней назад) — '+money(c.old)+'. Сейчас '+(c.delta===0?'столько же':(c.delta>0?'дешевле':'дороже')+' на '+money(Math.abs(c.delta)))+'.'
 }).join('\n')
}
