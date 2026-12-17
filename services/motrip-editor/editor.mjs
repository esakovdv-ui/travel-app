import {targets,eligible,record,identity} from './history.mjs'
import {attach,deliver} from './photos.mjs'
import {moscow,search,pick,draft,valid,expire} from './deals.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {api,dir} from './api.mjs'
const queue=JSON.parse(fs.readFileSync(dir+'queue.json'))
const state=dir+'state.json'
const s=fs.existsSync(state)?JSON.parse(fs.readFileSync(state)):{offset:0,posts:{}}
function save(){
 fs.writeFileSync(state+'.tmp',JSON.stringify(s),{mode:0o600})
 fs.renameSync(state+'.tmp',state)
}
const names={pin:'Закреп',poll:'Опрос',pool:'Бассейн',bed:'Спальные места',compare:'Цена тура'}
const {channel,channelId,username}=JSON.parse(fs.readFileSync(dir+'config.json'))
if(!s.owner || !Number.isSafeInteger(channelId) || !/^@[a-zA-Z0-9_]+$/.test(channel))throw Error('Missing configuration')
for(const p of queue){
 if(!['sendMessage','sendPoll'].includes(p.method)||p.body.chat_id!==channel)throw Error('Invalid queue')
}
s.tours ??= []
const prices=dir+'prices.json'
const history=fs.existsSync(prices)?JSON.parse(fs.readFileSync(prices)):{}
function persistPrices(){
 fs.writeFileSync(prices+'.tmp',JSON.stringify(history),{mode:0o600})
 fs.renameSync(prices+'.tmp',prices)
}
const materials=()=>[...s.tours.filter(p=>Date.now()-p.created<expire),...queue]
const send=(text,rows=[])=>api('sendMessage',{chat_id:s.owner,text,...(rows.length?{reply_markup:{inline_keyboard:rows}}:{})})
const button=(text,callback_data)=>({text,callback_data})
const status=id=>s.posts[id]?.status||'Черновик'
const body=p=>({...p.body,...(s.posts[p.id]?.text?{text:s.posts[p.id].text}:{}),chat_id:channelId})
const hash=p=>createHash('sha256').update(p.layout||'').update(JSON.stringify(p.slides||[])).update(JSON.stringify(body(p))).digest('hex').slice(0,16)
async function menu(){
 delete s.edit;delete s.pending;delete s.confirm;save()
 return send('Редакция «Мои путешествия» · @moitravels\nВыберите материал. Публикация только после отдельного подтверждения.',materials().map(p=>[button((p.deal?'✈ '+p.deal.hotel:names[p.id])+' · '+status(p.id),'view:'+p.id)]))
}
async function preview(p,confirm=false){
 if(p.layout==='gallery-v1'&&!p.files&&!p.buffers&&!await attach(p))return send('Фото временно недоступны. Откройте /menu позже.')
 const b=body(p),key=p.id+':'+hash(p)
 const rows=[...(b.reply_markup?.inline_keyboard||[])]
 const locked=['Отправлено','Сверить канал','Устарело'].includes(status(p.id))
 if(!locked){
 if(confirm)rows.push([button('Да, отправить в @moitravels','send:'+key)])
 else rows.push([button('Опубликовать…','check:'+key),button(status(p.id)==='Отложено'?'Вернуть':'Отложить','hold:'+key)])
 if(!confirm&&b.text&&!p.deal)rows.push([button('Изменить текст','edit:'+key)])
 }
 rows.push([button('К списку','list')])
 const content=b.text||[b.question,...b.options.map(o=>'• '+o.text)].join('\n')
 const caption=(p.note||'')+(confirm?'Подтвердите публикацию в @moitravels\n\n':'')+content
 if(p.deal&&caption.length>1024)throw Error('Caption too long')
 let msg
 if(p.layout==='gallery-v1'){
   if(!confirm){
     await deliver(p,s.owner)
     save()
   }
   msg=await send(confirm?'Подтвердите публикацию в @moitravels · фото '+p.files.length+'\n\n'+content:
     p.deal.hotel+' · '+p.files.length+' фото\n'+p.note,rows)
 }else msg=p.file?await api('sendPhoto',{chat_id:s.owner,photo:p.file,caption,reply_markup:{inline_keyboard:rows}}):await send(caption,rows)
 if(confirm){s.confirm=msg.message_id;s.pending=key}
 save()
}
async function handle(u){
 const c=u.callback_query,m=c?.message||u.message,user=c?.from||m?.from
 if(!user||user.is_bot||m?.chat?.type!=='private'||m.chat.id!==user.id)return
 if(user.id!==s.owner)return
 if(!c){
 if(m.text==='/pause'||m.text==='/resume'){
   s.paused=m.text==='/pause';save()
   return send(s.paused?'Поиск приостановлен. Включить /resume':'Поиск включён. Проверка ежедневно в 10:00 мск.')
 }
 if(m.text==='/start'||m.text==='/menu')return menu()
 const p=queue.find(p=>p.id===s.edit)
 if(p&&m.text&&m.text.length<=3900&&!m.text.startsWith('/')){
 s.posts[p.id]={text:m.text,status:'Изменено'};delete s.edit;delete s.pending;delete s.confirm;save();return preview(p)
 }
 return send('Откройте /menu для работы с материалами.')
 }
 await api('answerCallbackQuery',{callback_query_id:c.id}).catch(()=>{})
 const [act,id,digest]=(c.data||'').split(':')
 const p=materials().find(p=>p.id===id)
 const confirmed=s.confirm===m.message_id&&s.pending===id+':'+digest
 delete s.pending;delete s.confirm;delete s.edit;save()
 if(!p&&id?.startsWith('tour'))return send('Предложение устарело. Актуальные материалы в /menu')
 if(!p)return menu()
 if(act==='view'||digest!==hash(p)||['Отправлено','Сверить канал','Устарело'].includes(status(id)))return preview(p)
 if(act==='hold'){s.posts[id]={...s.posts[id],status:status(id)==='Отложено'?'Черновик':'Отложено'};return menu()}
 if(act==='edit'&&p.body.text&&!p.deal){s.edit=id;save();return send('Отправьте новый текст одним сообщением до 3900 знаков. Кнопка сохранится. Отмена /menu')}
 if(act==='check')return preview(p,true)
 if(act!=='send'||!confirmed||Date.now()/1000-m.date>300)return preview(p)
 if(p.deal){
   if(p.layout==='gallery-v1'&&!p.files)return preview(p)
   const rows=await search(p.deal.q,true).catch(()=>null)
   if(!rows)return send('Поиск не завершился. Публикации не было. Попробуйте позже через /menu')
   if(!valid(p,rows,Date.now())){
     s.posts[id]={status:'Устарело'};save()
     return send('Цена или условия изменились. Старое предложение заблокировано. /menu')
   }
 }
 const rights=await api('getChatMember',{chat_id:channelId,user_id:me.id}).catch(()=>null)
 if(!rights?.can_post_messages)return send('Не удалось подтвердить право публикации в @moitravels. Ничего не отправлено. /menu')
 s.posts[id]={...s.posts[id],status:'Сверить канал'};save()
 const {text,...fields}=body(p)
 const result=await (p.layout==='gallery-v1'?deliver(p,channelId):p.file?api('sendPhoto',{...fields,photo:p.file,caption:text}):api(p.method,body(p))).catch(()=>null)
 if(!result)return send('Нет подтверждения от Telegram. Проверьте канал вручную. Повтор заблокирован.')
 s.posts[id].status='Отправлено';s.posts[id].message=result.message_id;save()
 return send('Опубликовано https://t.me/moitravels/'+result.message_id+'\n/menu')
}
const me=await api('getMe')
if(me.username!==username)throw Error('Incorrect bot')
const chat=await api('getChat',{chat_id:channel})
if(chat.id!==channelId||chat.type!=='channel')throw Error('Channel mismatch')
console.log('Ready',queue.length)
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
   for(const batch of targets(Date.now())){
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
     const deal=pick(offers,s.tours,now)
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
runSearch()
let pollOK=false
while(true){
 try{
 const updates=await api('getUpdates',{offset:s.offset,timeout:22,allowed_updates:['message','callback_query']})
 if(!pollOK){console.log('Polling OK');pollOK=true}
 for(const u of updates){
 try{await handle(u)}catch{console.error('Update failed')}
 s.offset=u.update_id+1;save()
 }
 }catch{console.error('Polling failed');await new Promise(r=>setTimeout(r,5000))}
}
