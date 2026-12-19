import {expire as day,moscow} from './dates.mjs'
const categories=[
 ['Цены и выгода',/бронирован|рубл|₽|скидк|бюджет|выгод|дешев|стоимост/i],
 ['Маршруты и события',/маршрут|экскурс|выходн|канику|куда сход|музей|выставк|экспресс|афиша/i],
 ['Отели и отзывы',/отель|отел[еяию]|гостиниц|вашиоценки|resort|пляж/i],
 ['Практика',/совет|лайфхак|сохран|провер|аэропорт|рейс|багаж|чемодан|перел[её]т/i],
 ['Семейный отдых',/семейн|дет[ияе]|реб[её]н/i]
]
function count(value){
 const m=value?.trim().replace(/\s/g,'').match(/^(\d+(?:[.,]\d+)?)([KM])?$/i)
 return m?Math.round(Number(m[1].replace(',','.'))*({K:1000,M:1000000}[m[2]?.toUpperCase()]||1)):null
}
export function observations(html,now){
 const found=[]
 for(const b of html.split('data-post="').slice(1)){
   const id=Number(b.match(/^moitravels\/(\d+)"/)?.[1])
   const time=Date.parse(b.match(/<time[^>]*datetime="([^"]+)"/)?.[1])
   const views=count(b.match(/class="tgme_widget_message_views">([^<]+)/)?.[1])
   if(!id||!Number.isFinite(time)||time>now||!views)continue
   const raw=b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)<\/div>/s)?.[1]
   if(!raw)continue
   const text=raw.replace(/<[^>]+>/g,' ').replace(/&#33;/g,'!').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
   if(!text||/pinned|розыгрыш|конкурс|erid/i.test(text))continue
   const marks=[...b.matchAll(/<span class="tgme_reaction[^"]*">([^]*?)<\/span>/g)].map(m=>count(m[1].split('</i>').at(-1)))
   if(marks.includes(null))continue
   const reactions=marks.reduce((a,b)=>a+b,0)
   const category=categories.find(([,re])=>re.test(text.slice(0,320)))?.[0]||'Другое'
   found.push({id,time,views,reactions,category,title:Array.from(text).slice(0,58).join(''),at:now})
 }
 return found
}
export async function readChannel(depth,now){
 let page=''
 const rows=[]
 for(let i=0;i<depth;i++){
   try{
     const res=await fetch('https://t.me/s/moitravels'+page,{redirect:'error',signal:AbortSignal.timeout(10000)})
     if(!res.ok)break
     const html=await res.text()
     const items=observations(html,now)
     if(!items.length)break
     rows.push(...items)
     const first=html.match(/data-post="moitravels\/(\d+)"/)?.[1]
     if(!first||Number(first)<=1||page==='?before='+first)break
     page='?before='+first
   }catch{break}
 }
 return rows
}
export function mergeStats(stats,rows,now){
 stats.posts??={}
 for(const r of rows){
   const old=stats.posts[r.id]
   const age=now-r.time
   const first=old?.first||(age>=day&&age<=day+2*3600000?{views:r.views,reactions:r.reactions,at:now}:null)
   stats.posts[r.id]={...r,first}
 }
 if(rows.length)stats.updated=now
 for(const r of Object.values(stats.posts))if(now-r.time>day*550)delete stats.posts[r.id]
}
const median=values=>{
 const sorted=values.slice().sort((a,b)=>a-b)
 return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
}
const rate=r=>100*r.reactions/r.views
const pct=n=>n.toFixed(1).replace('.',',')
export function analyze(stats,now){
 const posts=Object.values(stats.posts||{})
 const live=posts.filter(r=>r.first&&now-r.time<day*90).map(r=>({...r,...r.first}))
 const archive=posts.filter(r=>now-r.time>day*90)
 const groups=rows=>[...new Set(rows.map(r=>r.category))].map(category=>{
   const subset=rows.filter(r=>r.category===category)
   return {category,n:subset.length,rate:median(subset.map(rate)),views:median(subset.map(r=>r.views))}
 }).sort((a,b)=>b.rate-a.rate)
 const stable=groups(live).filter(r=>r.n>=3&&r.category!=='Другое')
 const winners=stable.length>=2?stable.slice(0,2):[]
 const signal=winners.length?winners.map(r=>r.category+' · '+r.n+' постов, медиана '+pct(r.rate)+' реакций на 100 просмотров').join('\n'):'Недостаточно новых публикаций для сравнения. Чередуй разные темы.'
 const heading=stats.updated?moscow(stats.updated).slice(0,16).replace('T',' ')+' мск':'нет данных'
 const report=(rows,caption)=>{
   if(!rows.length)return caption+' · пока нет замеров'
   const top=rows.slice().sort((a,b)=>rate(b)-rate(a)).slice(0,3)
   return [caption+' · '+rows.length+' постов',...groups(rows).map(g=>g.category+' · '+g.n+' шт. · '+pct(g.rate)+' на 100 · '+g.views.toLocaleString('ru-RU')+' просм.'),
     ...top.map(r=>r.title+'…\n'+r.reactions+' реакц. / '+r.views+' просм. · https://t.me/moitravels/'+r.id)].join('\n')
 }
 const text=['📊 Отклик · '+heading,'Медианы по рубрикам. Реакции на 100 просмотров и просмотры. Рубрики определены по тексту.',
  report(live,'Первые 24–26 часов за последние 90 дней'),signal,
  report(archive,'Архив старше 90 дней, накопленные счётчики'),
  'Влияют на выбор тем только новые рубрики с тремя замерами и более, если таких рубрик хотя бы две. Считаем видимые реакции любого знака. Это не число людей или покупок.'].join('\n\n')
 return {text,signal,live:live.length,archive:archive.length,winners}
}
