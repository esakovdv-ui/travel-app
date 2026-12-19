import {campaign,art,sameSale,weekend} from './campaign.mjs'
import {connected,copy,publishMax} from './social.mjs'
import {cities,comparison,roundup,maxCopy,monday,offers,shortlist,unchanged} from './windows.mjs'
import {issue} from './writer.mjs'
import {readChannel,mergeStats,analyze} from './audience.mjs'
import {collect,build,due,feeds} from './radar.mjs'
import {plan,pulse,custom,short} from './desk.mjs'
import {targets,eligible,record,identity} from './history.mjs'
import {attach,deliver,curated} from './photos.mjs'
import {moscow,search,pick,draft,valid,expire} from './deals.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {api,dir} from './api.mjs'
const queue=JSON.parse(fs.readFileSync(dir+'queue.json'))
const stockFile=dir+'library.json'
if(fs.existsSync(stockFile))queue.push(...JSON.parse(fs.readFileSync(stockFile)))
if(new Set(queue.map(p=>p.id)).size!==queue.length)throw Error('Duplicate material')
const state=dir+'state.json'
const s=fs.existsSync(state)?JSON.parse(fs.readFileSync(state)):{offset:0,posts:{}}
function save(){
 fs.writeFileSync(state+'.tmp',JSON.stringify(s),{mode:0o600})
 fs.renameSync(state+'.tmp',state)
}
const names={pin:'Закреп',poll:'Опрос',pool:'Бассейн',bed:'Спальные места',compare:'Цена тура'}
const config=JSON.parse(fs.readFileSync(dir+'config.json'))
const {channel,channelId,username}=config
if(!s.owner || !Number.isSafeInteger(channelId) || !/^@[a-zA-Z0-9_]+$/.test(channel))throw Error('Missing configuration')
for(const p of queue){
 if(!['sendMessage','sendPoll'].includes(p.method)||p.body.chat_id!==channel)throw Error('Invalid queue')
}
s.tours ??= []
s.own ??= []
s.radar ??= []
s.aiDrafts ??= []
s.windows ??= []
const prices=dir+'prices.json'
const history=fs.existsSync(prices)?JSON.parse(fs.readFileSync(prices)):{}
function persistPrices(){
 fs.writeFileSync(prices+'.tmp',JSON.stringify(history),{mode:0o600})
 fs.renameSync(prices+'.tmp',prices)
}
const materials=()=>[...s.tours.filter(p=>Date.now()-p.created<expire),...activeAI(),...activeNews(),...windows(),...groups(),...s.own,...queue,pulse(history,Date.now(),channel)].filter(Boolean)
const send=(text,rows=[])=>api('sendMessage',{chat_id:s.owner,text,...(rows.length?{reply_markup:{inline_keyboard:rows}}:{})})
const button=(text,callback_data)=>({text,callback_data})
const status=id=>s.posts[id]?.status||'Черновик'
const body=p=>({...p.body,...(s.posts[p.id]?.text?{text:s.posts[p.id].text}:{}),chat_id:channelId})
const hash=p=>createHash('sha256').update(p.layout||'').update(JSON.stringify(p.slides||[])).update(JSON.stringify(body(p))).digest('hex').slice(0,16)
const keyFor=p=>p.id+':'+hash(p)
const title=p=>p.deal?'✈ '+p.deal.hotel:p.kind==='author'?Array.from(body(p).text.split('\n')[0]).slice(0,30).join(''):p.title||names[p.id]||p.id
const view=(p,prefix='')=>[button(prefix+title(p)+' · '+status(p.id),'view:'+p.id)]
function reset(){
 delete s.edit;delete s.pending;delete s.confirm;save()
}
function live(){
 const item=pulse(history,Date.now(),channel)
 return item&&momentReady(item)?item:null
}
function momentReady(item){
 return !s.posts[item.id]||s.posts[item.id].status==='Черновик'
}
const audienceFile=dir+'audience.json'
const metrics=fs.existsSync(audienceFile)?JSON.parse(fs.readFileSync(audienceFile)):{}
let measuring=false,lastCheck=0
async function measure(){
 const now=Date.now()
 if(measuring||s.paused||now-lastCheck<1800000)return
 lastCheck=now;measuring=true
 try{
  const rows=await readChannel(metrics.updated?1:6,now)
  if(!rows.length){console.error('No public counters');return}
  mergeStats(metrics,rows,now)
  fs.writeFileSync(audienceFile+'.tmp',JSON.stringify(metrics),{mode:0o600})
  fs.renameSync(audienceFile+'.tmp',audienceFile)
  console.log('Audience samples',Object.keys(metrics.posts).length)
 }finally{measuring=false}
}
const activeAI=()=>s.aiDrafts.filter(p=>!p.archived&&Date.now()<p.until)
async function writing(){
 reset()
 const items=activeAI()
 return send((s.aiOff?'ИИ-редактор на паузе · /ai_on':'ИИ-редактор «Мои путешествия» · пауза /ai_off')+
  (items.length?'\n\nОткройте текст для правки или согласования.':'\n\nСвежих текстов пока нет.'),[
  ...items.map(p=>view(p)),[button('Отклик','stats'),button('Меню','list')]])
}
function pilotReport(){
 const messages=[...new Set(Object.entries(s.posts).filter(([id,p])=>id.startsWith('dates')&&p.status==='Отправлено').map(([,p])=>p.message))]
 const lines=messages.slice(-3).map(id=>{
   const first=metrics.posts?.[id]?.first
   return 'https://t.me/moitravels/'+id+' · '+(first?first.views+' просм., реакций '+first.reactions:'нет замера за первые сутки')
 })
 return ['Даты решают · опубликовано '+messages.length,...lines,'Один выпуск с несколькими отелями считается один раз. Переходы и брони проверяются отдельно.'].join('\n')
}
async function report(){
 reset()
 return api('sendMessage',{chat_id:s.owner,text:pilotReport()+'\n\n'+analyze(metrics,Date.now()).text,link_preview_options:{is_disabled:true},
  reply_markup:{inline_keyboard:[[button('Черновики ИИ','writing'),button('Меню','list')]]}})
}
let receiving=false
async function receive(){
 const path=dir+'edition.json'
 if(receiving||s.paused||s.radarOff||s.aiOff||!fs.existsSync(path))return
 receiving=true
 try{
   const now=Date.now(),day=moscow(now).slice(0,10)
   if(s.aiDay===day){fs.unlinkSync(path);return}
   const data=JSON.parse(fs.readFileSync(path))
   if(data.day!==day){fs.renameSync(path,dir+'expired-edition.json');return}
   const posts=issue(data,now,channel,s.aiDrafts)
   s.aiDrafts=s.aiDrafts.filter(p=>now-p.created<30*expire)
   s.aiDrafts.unshift(...posts)
   s.aiDay=day;save();fs.unlinkSync(path)
   for(const p of posts)await preview(p)
   s.aiDelivered=day;save()
   console.log('Private AI review delivered',day,posts.length)
 }finally{receiving=false}
}
const activeNews=()=>s.radar.filter(p=>Date.now()<p.until)
async function overview(automatic=false){
 if(!automatic)reset()
 const rows=activeNews()
 const buttons=rows.map(p=>view(p))
 buttons.push([button('Меню','list')])
 const samples=automatic?rows.filter(p=>moscow(p.created).slice(0,10)===s.issueDay).map(p=>body(p).text).join('\n\n———\n\n'):''
 const text=[s.brief||'Обзор появится после первого сбора.',s.radarOff?'Сбор приостановлен. Включить /news_on':'Обновление в 09:00 и 16:00 мск · пауза /news_off',
 rows.length?'Откройте черновик для правки или согласования.':'Свежих черновиков пока нет.'].join('\n\n')
 const full=text+'\n\n—— Черновики ——\n\n'+samples
 await api('sendMessage',{chat_id:s.owner,text:samples&&full.length<=4096?full:text,link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:buttons}})
}
let scanning=false
async function scan(){
 const now=Date.now()
 if(scanning||!due(s,now))return
 scanning=true
 try{
   const data=await collect(now)
   if(s.paused||s.radarOff)return
   if(data.failed.length===Object.keys(feeds).length){
     s.nextTry=Date.now()+3600000
     s.brief='Источники не ответили. Повтор через час в часы работы редакции.'
     save();console.error('No feeds available');return
   }
   const stamp=moscow(now),date=stamp.slice(0,10)
   s.newsSlot=date+(Number(stamp.slice(11,13))<16?'am':'pm')
   delete s.nextTry
   for(const old of s.radar.filter(p=>now-p.created>=expire*8))delete s.posts[old.id]
   s.radar=s.radar.filter(p=>now-p.created<expire*8)
   const {brief,drafts}=build(data,s.radar,now,channel)
   s.brief=brief
   if(s.issueDay!==date&&drafts.length){
     s.radar.unshift(...drafts)
     s.issueDay=date
     s.issuePending=date
   }
   save()
   console.log('Feeds checked',Object.keys(feeds).length-data.failed.length,'posts',data.rows.length,'active drafts',activeNews().length)
 }finally{scanning=false}
}
let notifying=false
async function checkNews(){
 if(notifying)return
 notifying=true
 try{
   await scan()
   const stamp=moscow()
   if(s.aiDay===s.issuePending||(!s.aiOff&&stamp.slice(11,16)<'16:00')||!s.issuePending||s.issuePending!==stamp.slice(0,10)||stamp.slice(11,16)<'09:00'||stamp.slice(11,16)>='22:00'||
     s.paused||s.radarOff||!activeNews().length)return
   // Persist before delivery so a timeout or restart cannot cause repeated alerts.
   delete s.issuePending;save()
   await overview(true)
   console.log('Private editorial issue delivered',s.issueDay)
 }catch{console.error('News check or review notification failed')}
 finally{notifying=false}
}
const windows=()=>s.windows.filter(p=>Date.now()<p.until)
function groups(){
 return Object.keys(cities).map(city=>roundup(windows().filter(p=>p.deal.q.city===city&&ready(p)),channel)).filter(Boolean)
}
function ready(p){
 return !['Отложено','Отправлено','Сверить канал','Устарело'].includes(status(p.id))
}
const dateRow=p=>[button(p.deal.q.name+' · '+p.deal.hotel.slice(0,24)+' · '+p.deal.price.toLocaleString('ru-RU')+' ₽ · '+status(p.id),'view:'+p.id)]
async function today(){
 reset()
 const posts=[...activeAI(),...s.own,...groups(),...s.tours.filter(p=>Date.now()-p.created<expire)].filter(ready)
 return send(posts.length?'Мои путешествия · выберите пост':'Готовых постов пока нет. Создайте свой или откройте подборки.',[
 ...posts.slice(0,8).map(p=>[button(title(p),'view:'+p.id)]),
 [button('＋ Свой пост','compose'),button('Ещё','more')]])
}
async function more(){
 return send('Материалы и результаты',[
 [button('Выходные · Сочи','new:sochi'),button('Петербург','new:spb')],
 [button('Сравнить даты','windows'),button('Новости','news')],
 [button('План','week'),button('Библиотека','stock')],
 [button('Статистика','stats'),button('Мои тексты','writing')],
 [button('← К постам','today')]])
}
async function dateMenu(message=''){
 reset()
 const rows=[...groups().map(p=>view(p)),...windows().map(dateRow)]
 for(const [code,[,name]] of Object.entries(cities))rows.push([button('Сравнить · '+name,'compareDates:'+code)])
 rows.push([button('Сегодня','today'),button('Меню','list')])
 return send('Даты решают · отели на двоих\n\nДве ночи в одном отеле, без питания. Сравниваем ближайший понедельник с пятницей той же недели. До заезда минимум два календарных дня при поиске. Разница от 15%.\n\n'+
  (message||'Выберите город. Можно выпустить подборку или открыть один отель с фотографиями. Подборка хранится сутки.')+'\n\nMAX — только текст для копирования.',rows)
}
let comparing=false
async function refreshCity(city,notify=true){
 if(!Object.hasOwn(cities,city))return
 if(comparing)return notify?send('Сравнение уже идёт. Результат появится в /dates.'):null
 comparing=true
 try{
  const start=monday(Date.now())
  const rows=await offers(city,start)
  const now=Date.now()
  const candidates=shortlist(rows.filter(d=>!s.publishedWindows?.[d.id+'_'+start]),curated)
  const next=candidates.map(d=>comparison(d,now,channel))
  const previous=windows().filter(p=>p.deal.q.city!==city)
  s.windows=[...next,...previous]
  console.log('Date candidates',city,rows.length,'selected',next.length)
  save()
  if(notify)await dateMenu(cities[city][1]+' · '+short(start)+' и '+short(new Date(Date.parse(start)+4*expire).toISOString().slice(0,10))+
   '\nПодходящих вариантов — '+rows.length+'. В подборке — '+next.length+'. '+(next.length?'Сначала доступный вариант, затем альтернативы.':'Новых предложений нет.'))
 }catch{
  console.error('Stay comparison failed',city)
  if(notify)await send('Не удалось получить обе выдачи. Проверьте /dates позже.')
 }finally{comparing=false}
}
const menu=today
async function week(){
 reset()
 const items=materials()
 const slots=plan(items,s,Date.now())
 s.plan=Object.fromEntries(slots);save()
 const rows=slots.map(([date,id])=>view(items.find(p=>p.id===id),short(date)+' · '))
 if(activeAI().length)rows.push([button('✍ Тексты ИИ','writing')])
 if(activeNews().length)rows.push([button('🗞 Новости и конкуренты','news')])
 const fresh=live()
 if(fresh)rows.push([button('📊 Срез цен за сегодня','pulse')])
 rows.push([button('Даты решают','windows'),button('Сегодня','today')])
 for(const p of items.filter(p=>p.deal&&!p.window&&momentReady(p)))rows.push(view(p))
 rows.push([button('Запас','stock:0'),button('В меню','list')])
 return send('📅 План на семь дней · Москва\n\n'+slots.length+' из 7 тем готово. Даты рекомендованные. Туры и сводка идут отдельно, пока данные свежие.\n\nВыберите материал для просмотра.',rows)
}
async function stock(page=0){
 reset()
 const items=materials().filter(p=>p.kind||p.snapshot)
 const start=page*8,rows=items.slice(start,start+8).map(p=>view(p))
 const nav=[]
 if(start>0)nav.push(button('←','stock:'+(page-1)))
 if(start+8<items.length)nav.push(button('→','stock:'+(page+1)))
 if(nav.length)rows.push(nav)
 rows.push([button('Свой текст','compose'),button('План','week'),button('Меню','list')])
 const ready=items.filter(p=>['Черновик','Изменено'].includes(status(p.id))).length
 return send('📚 Запас редакции · готово '+ready+'\nОтложенные материалы можно вернуть из карточки.',rows)
}
async function compose(){
 reset();s.edit='new';save()
 return send('Пришлите пост одним сообщением до 3900 знаков. Я сохраню его в запасе. Отмена /menu')
}
async function showPulse(){
 reset()
 const p=pulse(history,Date.now(),channel)
 if(!p)return send('Сегодня пока нет выборки хотя бы из шести отелей 5★ на одни даты. /week')
 return preview(p)
}
async function preview(p,confirm=false){
 if((p.window||p.layout==='gallery-v1')&&!p.files&&!p.buffers&&!await attach(p))return send('Фото временно недоступны. Откройте /menu позже.')
 const b=body(p),key=p.id+':'+hash(p)
 const rows=[]
 const locked=['Отправлено','Сверить канал','Устарело'].includes(status(p.id))
 if(!locked){
  if(confirm)rows.push([button('Да, отправить в @moitravels','send:'+key)])
  else{
   rows.push([button('Опубликовать в Telegram →','check:'+key)])
   if(p.ai&&p.note)rows.push([button('Источники','sources:'+p.id)])
   if(b.text)rows.push([button(connected(config)?'В MAX →':'Текст для MAX','mx:'+key),...(p.sale?[button('Сторис · 3 фото','story:'+key)]:[])])
   rows.push([...(b.text&&!p.deal&&!p.group&&!p.snapshot&&!p.sale?[button('Изменить','edit:'+key)]:[]),button(status(p.id)==='Отложено'?'Вернуть':'Отложить','hold:'+key)])
  }
 }
 rows.push([button(confirm?'Отмена':'Все посты','today')])
 const content=b.text||[b.question,...b.options.map(o=>'• '+o.text)].join('\n')
 const caption=(p.note||'')+(confirm?'Подтвердите публикацию в @moitravels\n\n':'')+content
 if(p.deal&&content.length>1024)throw Error('Caption too long')
 let msg
 if(p.sale){
   const photos=p.file?null:await art(p)
   msg=await api('sendPhoto',{chat_id:s.owner,photo:p.file||'attach://photo0',caption:b.text,caption_entities:b.entities,reply_markup:{inline_keyboard:rows}},photos)
   p.file=msg.photo.at(-1).file_id
 }else if(p.group){
   await api('sendMessage',{...b,chat_id:s.owner})
   msg=await send(confirm?'Подтвердите публикацию подборки в @moitravels':p.note.split('——')[0],rows)
 }else if(p.radar||p.ai){
   const text=(confirm?'Подтвердите публикацию в @moitravels\n\n':'')+content
   msg=await api('sendMessage',{chat_id:s.owner,text,link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:rows}})
 }else if(p.layout==='gallery-v1'){
   if(!confirm){
     await deliver(p,s.owner)
     save()
   }
   msg=await send(confirm?'Подтвердите публикацию в @moitravels · фото '+p.files.length+'\n\n'+content:
     p.deal.hotel+' · '+p.files.length+' фото\n'+p.note,rows)
 }else msg=p.file?await api('sendPhoto',{chat_id:s.owner,photo:p.file,caption,reply_markup:{inline_keyboard:rows}}):await send(caption,rows)
 if(confirm){s.confirm=msg.message_id;s.pending=key;s.destination='tg'}
 save()
}
async function handle(u){
 const c=u.callback_query,m=c?.message||u.message,user=c?.from||m?.from
 if(!user||user.is_bot||m?.chat?.type!=='private'||m.chat.id!==user.id)return
 if(user.id!==s.owner)return
 if(!c){
 if(m.text==='/pause'||m.text==='/resume'){
   s.paused=m.text==='/pause';save()
   return send(s.paused?'Поиск туров и сбор новостей приостановлены. Включить /resume':'Поиск туров включён. Новости — /news')
 }
 if(m.text==='/more')return more()
 if(m.text==='/start'||m.text==='/menu')return menu()
 if(m.text==='/today')return today()
 if(m.text==='/dates')return dateMenu()
 if(m.text==='/ai')return writing()
 if(m.text==='/stats')return report()
 if(m.text==='/ai_off'||m.text==='/ai_on'){
   s.aiOff=m.text==='/ai_off';save();return writing()
 }
 if(m.text==='/news')return overview()
 if(m.text==='/news_off'||m.text==='/news_on'){
   s.radarOff=m.text==='/news_off';save()
   return send(s.radarOff?'Новости и мониторинг приостановлены. Включить /news_on':'Сбор включён. Обзор /news')
 }
 if(m.text==='/week')return week()
 if(m.text==='/stock')return stock()
 if(m.text==='/pulse')return showPulse()
 if(m.text==='/draft')return compose()
 if(s.edit==='new'){
   if(!m.text||m.text.startsWith('/'))return send('Нужен обычный текст. Отмена /menu')
   const item=custom(m.text,channel,'own'+m.message_id)
   if(!item)return send('Нужен текст от 1 до 3900 знаков. Отмена /menu')
   s.own.unshift(item);reset();return preview(item)
 }
 const p=[...queue,...s.own,...activeAI(),...activeNews()].find(p=>p.id===s.edit)
 if(p&&ready(p)&&!p.sale&&m.text&&m.text.length<=3900&&!m.text.startsWith('/')){
 s.posts[p.id]={text:m.text,status:'Изменено'};delete s.edit;delete s.pending;delete s.confirm;save();return preview(p)
 }
 return today()
 }
 await api('answerCallbackQuery',{callback_query_id:c.id}).catch(()=>{})
 const [act,id,digest]=(c.data||'').split(':')
 if(act==='more')return more()
 if(act==='new'&&['sochi','spb'].includes(id)){
   const start=weekend(Date.now())
   const last=s.aiDrafts.find(p=>p.sale?.key===id&&p.sale.start===start&&!p.archived&&status(p.id)!=='Устарело')
   if(last&&['Отправлено','Сверить канал'].includes(status(last.id)))return send('Этот выпуск уже отправлялся. Проверьте канал.')
   await send('Ищу цены на две ночи с '+start.split('-').reverse().join('.')+'…')
   const fresh=await campaign(id,start,channel)
   if(!fresh)return send('На эти даты нет двух доступных тарифов. Попробуйте другое направление.',[[button('Ещё','more')]])
   if(last)last.archived=true
   s.aiDrafts.unshift(fresh);save()
   return preview(fresh)
 }
 if(act==='sources'&&activeAI().find(p=>p.id===id)?.note)return send(activeAI().find(p=>p.id===id).note.split('——')[0])
 if(act==='today'||act==='list')return today()
 if(act==='windows')return dateMenu()
 if(act==='compareDates'&&Object.hasOwn(cities,id)){
   reset()
   await send('Сверяю будни и выходные. Подборка придёт в этот чат.')
   return refreshCity(id)
 }
 if(act==='stats')return report()
 if(act==='writing')return writing()
 if(act==='news')return overview()
 if(act==='week')return week()
 if(act==='stock')return stock(Number(id)||0)
 if(act==='compose')return compose()
 if(act==='pulse')return showPulse()
 const p=materials().find(p=>p.id===id)
 const confirmed=s.confirm===m.message_id&&s.pending===id+':'+digest&&(s.destination||'tg')===(act==='mxsend'?'max':'tg')
 delete s.pending;delete s.confirm;delete s.edit;save()
 if(!p&&s.aiDrafts.some(item=>item.id===id&&item.archived))return send('Этот текст заменён. Откройте свежие варианты.',[[button('Новые посты','today')]])
 if(!p&&id?.startsWith('sale'))return send('Срок предложения истёк.',[[button('Все посты','today')]])
 if(!p&&id?.startsWith('dates'))return send('Подборка обновилась или устарела. /dates')
 if(!p&&id?.startsWith('ai'))return send('Срок черновика истёк. /ai')
 if(!p&&id?.startsWith('rad'))return send('Срок черновика истёк. Свежие темы /news')
 if(!p&&id?.startsWith('pulse'))return send('Сводка устарела. Новый срез /pulse')
 if(!p&&id?.startsWith('tour'))return send('Срок предложения истёк. Публикации не было.',[[button('Свежие посты','today')]])
 if(!p)return menu()
 if(status(id)==='Устарело')return send('Цена или условия изменились. Старый пост снят.',[[button('Свежие посты','today')]])
 if(act==='story'&&p.sale&&digest===hash(p)){
  const images=await art(p,true)
  return api('sendMediaGroup',{chat_id:s.owner,media:images.map((_,i)=>({type:'photo',media:'attach://photo'+i}))},images)
 }
 const mx=act==='mxsend'
 if((act==='mx'||act==='max'||mx)&&digest===hash(p)&&body(p).text){
   const text=copy(body(p))
   if(text.length>4000)return send('Текст для MAX длиннее 4000 знаков. Сократите его.')
   if(!connected(config))return api('sendMessage',{chat_id:s.owner,text,link_preview_options:{is_disabled:true}})
   if(s.maxPosts?.[id])return send('Этот пост уже отправлялся в MAX. Проверьте канал.')
   if(!mx){
     const msg=await send(text,[[button('Отправить текст в MAX · '+config.maxName,'mxsend:'+keyFor(p))],[button('Отмена','today')]])
     s.confirm=msg.message_id;s.pending=keyFor(p);s.destination='max';s.maxTarget=config.maxChannelId;save();return
   }
   if(s.maxTarget!==config.maxChannelId||!confirmed)return send('Откройте MAX заново через /menu')
 }else if(mx)return today()
 if(status(id)==='Сверить канал')return send('Telegram не подтвердил прошлую отправку. Сверьте канал перед повтором.')
 if(!mx&&status(id)==='Отправлено')return send('Уже опубликовано https://t.me/moitravels/'+s.posts[id].message,body(p).text?[[button('Версия MAX','mx:'+keyFor(p))]]:[])
 if(act==='view'||digest!==hash(p))return preview(p)
 if(act==='hold'){s.posts[id]={...s.posts[id],status:status(id)==='Отложено'?'Черновик':'Отложено'};return today()}
 if(act==='edit'&&p.body.text&&!p.deal&&!p.group&&!p.snapshot&&!p.sale){s.edit=id;save();return send('Пришлите новый текст одним сообщением. Отмена /menu')}
 if(act==='check')return preview(p,true)
 if((act!=='send'&&!mx)||!confirmed||Date.now()/1000-m.date>300)return send('Подтверждение истекло или отменено. Пост не отправлен.',[view(p)])
 if(p.sale||p.deal||p.group)await send('Перепроверяю цену. Сообщу результат здесь.')
 if(p.sale){
  let updated
  try{updated=await campaign(p.sale.key,p.sale.start,channel)}catch{return send('Поиск не ответил. Ничего не отправлено.',[view(p)])}
  if(!sameSale(p.sale,updated?.sale)){
    s.posts[id]={status:'Устарело'}
    if(updated)s.aiDrafts.unshift(updated)
    save()
    if(!updated)return send('Предложение больше недоступно.',[[button('Все посты','today')]])
    await send('Цена изменилась. Ничего не отправлено. Ниже новый вариант.')
    return preview(updated)
  }
 }
 const selected=p.group?windows().filter(item=>p.parts.includes(item.id)):p.window?[p]:[]
 if(p.window||p.group){
   if(p.window&&!p.files)return preview(p)
   if(!selected.length||(p.group&&selected.length!==p.parts.length))return send('Подборка устарела. /dates')
   const q=selected[0].deal.q
   const rows=await offers(q.city,q.start).catch(()=>null)
   if(!rows)return send('Не удалось проверить обе цены. Публикации не было. /dates')
   const bad=selected.filter(item=>!unchanged(item,rows,Date.now())||s.publishedWindows?.[item.deal.id+'_'+q.start])
   if(bad.length){
     for(const item of bad)s.posts[item.id]={status:'Устарело'}
     save()
     return send('Условия изменились или материал уже опубликован. Весь выпуск остановлен. Обновите /dates')
   }
 }else if(p.deal){
   if(p.layout==='gallery-v1'&&!p.files)return preview(p)
   const rows=await search(p.deal.q,true).catch(()=>null)
   if(!rows)return send('Поиск не завершился. Публикации не было. Попробуйте позже через /menu')
   if(!valid(p,rows,Date.now())){
     const match=rows.find(d=>d.id===p.deal.id&&d.link===p.deal.link&&d.hotel===p.deal.hotel&&d.city===p.deal.city&&d.stars===p.deal.stars)
     s.posts[id]={status:'Устарело'};save()
     if(match&&match.price!==p.deal.price){
       const next=draft(match,Date.now(),channel)
       next.id='tourR'+Date.now()
       if(await attach(next)){
         s.tours.unshift(next);save()
         await send('Цена изменилась. Публикации не было. Новый вариант ниже.')
         return preview(next)
       }
     }
     return send(match?'Тур больше не проходит отбор по выгоде. Публикации не было.':'Нет прежнего предложения на эти даты. Публикации не было.',[[button('Свежие посты','today')]])
   }
 }
 if((p.ai||p.radar||p.window||p.group)&&Date.now()>=p.until)return today()
 if(mx){
   if(Date.now()>=p.until)return today()
   s.maxPosts??={};s.maxPosts[id]='pending';save()
   try{s.maxPosts[id]=await publishMax(config,copy(body(p)))}catch{return send('Нет подтверждения от MAX. Проверьте канал, повтор заблокирован.')}
   save();return send('Опубликовано в MAX · '+config.maxName)
 }
 const rights=await api('getChatMember',{chat_id:channelId,user_id:me.id}).catch(()=>null)
 if(!rights?.can_post_messages)return send('Не удалось подтвердить право публикации в @moitravels. Ничего не отправлено. /menu')
 if((p.ai||p.radar||p.window||p.group)&&Date.now()>=p.until)return send('Срок черновика истёк. /menu')
 if(p.snapshot){
   const fresh=pulse(history,Date.now(),channel)
   if(!fresh||fresh.id!==id||hash(fresh)!==digest)return send('Сводка обновилась. Проверьте /pulse заново.')
 }
 for(const item of selected){
   s.publishedWindows??={}
   s.publishedWindows[item.deal.id+'_'+item.deal.q.start]=id
   s.posts[item.id]={status:'Сверить канал'}
 }
 s.posts[id]={...s.posts[id],status:'Сверить канал'};save()
 const {text,...fields}=body(p)
 let rejected=false
 const result=await (p.layout==='gallery-v1'?deliver(p,channelId):p.file?api('sendPhoto',{chat_id:channelId,photo:p.file,caption:text,caption_entities:fields.entities,reply_markup:fields.reply_markup}):api(p.method,body(p))).catch(e=>{rejected=e.rejected;console.error('Publish failed',id,e.rejected||'unknown');return null})
 if(rejected){
   for(const item of selected){
     delete s.publishedWindows[item.deal.id+'_'+item.deal.q.start]
     s.posts[item.id]={status:'Черновик'}
   }
   s.posts[id].status='Черновик';save()
   return send('Telegram отклонил публикацию ('+rejected+'). '+(rejected===403?'Проверьте права бота.':rejected===429?'Подождите минуту и попробуйте снова.':'Проверьте текст и вложения.'),[view(p)])
 }
 if(!result)return send('Нет подтверждения от Telegram. Проверьте канал вручную. Повтор заблокирован.')
 for(const item of selected)s.posts[item.id]={status:'Отправлено',message:result.message_id}
 s.posts[id].status='Отправлено';s.posts[id].message=result.message_id;save()
 return send('Опубликовано https://t.me/moitravels/'+result.message_id,[[button('Все посты','today')]])
}
const me=await api('getMe')
if(me.username!==username)throw Error('Incorrect bot')
const chat=await api('getChat',{chat_id:channel})
if(chat.id!==channelId||chat.type!=='channel')throw Error('Channel mismatch')
console.log('Ready',queue.length)
const replacement=dir+'replacement.json'
if(fs.existsSync(replacement)){
 const revised=JSON.parse(fs.readFileSync(replacement))
 if(!s.replacedDec19&&revised.length===2&&revised.every(p=>p.sale&&p.until>Date.now()&&p.body.chat_id===channel)){
   for(const p of s.aiDrafts)if(/^ai202612(17|18|19)x[01]$/.test(p.id)&&!s.posts[p.id])p.archived=true
   s.aiDrafts.unshift(...revised)
   s.replacedDec19=true
   reset()
   console.log('Replaced drafts',s.aiDrafts.filter(p=>p.archived).length)
 }
 fs.renameSync(replacement,dir+'replacement.done.json')
}
// Only refresh an unreviewed, still-valid photo draft. Never post it to the channel.
async function refreshLayout(){
 const p=s.tours.find(t=>t.file&&!t.files&&!s.posts[t.id]&&Date.now()-t.created<expire)
 if(!p||s.confirm||s.paused||s.edit||p.id!=='tour'+moscow().slice(0,10).replaceAll('-',''))return
 const rows=await search(p.deal.q,true)
 if(!valid(p,rows,Date.now()))return
 const match=rows.find(r=>r.id===p.deal.id&&r.price===p.deal.price&&r.city===p.deal.city&&r.hotel===p.deal.hotel&&r.stars===p.deal.stars)
 const updated=draft({...match,changes:p.deal.changes},Date.now(),channel)
 if(!await attach(updated)||!updated.slides.length)return
 s.tours[s.tours.indexOf(p)]=updated
 await preview(updated)
 console.log('Private layout refreshed',p.id)
}
await refreshLayout().catch(()=>console.error('Private layout refresh failed'))
let busy=false
async function tick(){
 const stamp=moscow(), today=stamp.slice(0,10)
 const upgrade=s.sentDay===today&&!s.cardMigration&&s.tours.some(p=>!p.file&&!p.files&&p.id==='tour'+today.replaceAll('-','')&&!s.posts[p.id])
 if(busy||s.paused||(!upgrade&&s.sentDay===today)||stamp.slice(11,16)<'10:00'||stamp.slice(11,16)>='21:00')return
 if(upgrade&&s.migrationTried)return
 if(!upgrade&&s.scanDay===today&&(s.attempts>=3||Date.now()-s.lastScan<3600000))return
 busy=true
 try{
   if(upgrade)s.migrationTried=true
   s.attempts=s.scanDay===today?s.attempts+1:1
   s.scanDay=today;s.lastScan=Date.now();save()
   const offers=[]
   let complete=0
   for(const batch of targets(Date.now()).flatMap(group=>[group,group.map(q=>({...q,pair:true}))])){
     if(s.paused)return
     const results=await Promise.allSettled(batch.map(q=>search(q,true)))
     for(const result of results){
       if(result.status!=='fulfilled')continue
       complete++
       const rows=result.value
       record(history,rows,Date.now())
       offers.push(...rows.filter(r=>r.n>=6 && eligible(r)))
     }
     persistPrices()
   }
   console.log('Search completed',complete,'eligible',offers.length)
   const now=Date.now()
   if(s.paused||moscow(now).slice(0,10)!==today)return
   if(upgrade){
     const old=s.tours.find(p=>p.id==='tour'+today.replaceAll('-',''))
     const match=offers.find(r=>identity(r)===identity(old.deal)&&r.price===old.deal.price)
     if(!match||s.posts[old.id]||s.confirm)return
     const updated=draft(match,now,channel)
     if(!await attach(updated)||s.posts[old.id]||s.paused||s.confirm)return
     s.cardMigration=true
     s.tours[s.tours.indexOf(old)]=updated
     await preview(updated)
     return
   }
   for(const p of s.tours.filter(p=>now-p.created>=expire*7))delete s.posts[p.id]
   s.tours=s.tours.filter(p=>now-p.created<expire*7)
   let post
   for(let i=0;i<4;i++){
     const preferPair=!s.tours[0]?.deal.q.pair
     const deal=pick(offers.filter(d=>!!d.q.pair===preferPair),s.tours,now)||pick(offers,s.tours,now)
     if(!deal)break
     let candidate
     try{candidate=draft(deal,now,channel)}catch{}
     if(candidate&&await attach(candidate)){post=candidate;break}
     offers.splice(offers.indexOf(deal),1)
   }
   if(!post||s.paused){save();return}
   s.tours.unshift(post)
   s.sentDay=today
   s.cardMigration=true
   await preview(post)
   console.log('Sent private review',post.id)
 }finally{busy=false}
}
const runSearch=()=>tick().catch(()=>console.error('Search or private delivery failed'))
setInterval(runSearch,60000)
// Optional, single-use pilot seed. Never send a message on startup.
if(!s.paused&&!s.windowSeed&&fs.existsSync(dir+'pilot-city.json')){
 const {city,day}=JSON.parse(fs.readFileSync(dir+'pilot-city.json'))
 if(day===moscow().slice(0,10)&&Object.hasOwn(cities,city)){
   s.windowSeed=day;save()
   refreshCity(city,false).catch(()=>console.error('Pilot selection failed'))
 }
}
const refreshDesk=()=>{
 receive().catch(()=>console.error('Private AI delivery failed'))
 measure().catch(()=>console.error('Counters failed'))
}
setInterval(refreshDesk,15000)
refreshDesk()
setInterval(checkNews,60000)
checkNews()
runSearch()
let pollOK=false
while(true){
 try{
 const updates=await api('getUpdates',{offset:s.offset,timeout:22,allowed_updates:['message','callback_query']})
 if(!pollOK){console.log('Polling OK');pollOK=true}
 for(const u of updates){
 try{await handle(u)}catch(e){
   console.error('Update failed',e.name)
   if((u.callback_query||u.message)?.from?.id===s.owner)await send('Не удалось завершить действие. Откройте /menu и проверьте статус.').catch(()=>{})
 }
 s.offset=u.update_id+1;save()
 }
 }catch{console.error('Polling failed');await new Promise(r=>setTimeout(r,5000))}
}
