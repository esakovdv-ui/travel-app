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
const send=(text,rows=[])=>api('sendMessage',{chat_id:s.owner,text,...(rows.length?{reply_markup:{inline_keyboard:rows}}:{})})
const button=(text,callback_data)=>({text,callback_data})
const status=id=>s.posts[id]?.status||'Черновик'
const body=p=>({...p.body,...(s.posts[p.id]?.text?{text:s.posts[p.id].text}:{}),chat_id:channelId})
const hash=p=>createHash('sha256').update(JSON.stringify(body(p))).digest('hex').slice(0,16)
async function menu(){
 delete s.edit;delete s.pending;delete s.confirm;save()
 return send('Редакция Motrip · @moitravels\nВыберите материал. Публикация только после отдельного подтверждения.',queue.map(p=>[button(names[p.id]+' · '+status(p.id),'view:'+p.id)]))
}
async function preview(p,confirm=false){
 const b=body(p),key=p.id+':'+hash(p)
 const rows=[...(b.reply_markup?.inline_keyboard||[])]
 const locked=['Отправлено','Сверить канал'].includes(status(p.id))
 if(!locked){
 if(confirm)rows.push([button('Да, отправить в @moitravels','send:'+key)])
 else rows.push([button('Опубликовать…','check:'+key),button(status(p.id)==='Отложено'?'Вернуть':'Отложить','hold:'+key)])
 if(!confirm&&b.text)rows.push([button('Изменить текст','edit:'+key)])
 }
 rows.push([button('К списку','list')])
 const content=b.text||[b.question,...b.options.map(o=>'• '+o.text)].join('\n')
 const msg=await send((confirm?'Подтвердите публикацию в @moitravels\n\n':'')+content,rows)
 if(confirm){s.confirm=msg.message_id;s.pending=key}
 save()
}
async function handle(u){
 const c=u.callback_query,m=c?.message||u.message,user=c?.from||m?.from
 if(!user||user.is_bot||m?.chat?.type!=='private'||m.chat.id!==user.id)return
 if(user.id!==s.owner)return
 if(!c){
 if(m.text==='/start'||m.text==='/menu')return menu()
 const p=queue.find(p=>p.id===s.edit)
 if(p&&m.text&&m.text.length<=3900&&!m.text.startsWith('/')){
 s.posts[p.id]={text:m.text,status:'Изменено'};delete s.edit;delete s.pending;delete s.confirm;save();return preview(p)
 }
 return send('Откройте /menu для работы с материалами.')
 }
 await api('answerCallbackQuery',{callback_query_id:c.id}).catch(()=>{})
 const [act,id,digest]=(c.data||'').split(':')
 const p=queue.find(p=>p.id===id)
 const confirmed=s.confirm===m.message_id&&s.pending===id+':'+digest
 delete s.pending;delete s.confirm;delete s.edit;save()
 if(!p)return menu()
 if(act==='view'||digest!==hash(p)||['Отправлено','Сверить канал'].includes(status(id)))return preview(p)
 if(act==='hold'){s.posts[id]={...s.posts[id],status:status(id)==='Отложено'?'Черновик':'Отложено'};return menu()}
 if(act==='edit'&&p.body.text){s.edit=id;save();return send('Отправьте новый текст одним сообщением до 3900 знаков. Кнопка сохранится. Отмена /menu')}
 if(act==='check')return preview(p,true)
 if(act!=='send'||!confirmed||Date.now()/1000-m.date>300)return preview(p)
 const rights=await api('getChatMember',{chat_id:channelId,user_id:me.id}).catch(()=>null)
 if(!rights?.can_post_messages)return send('Не удалось подтвердить право публикации в @moitravels. Ничего не отправлено. /menu')
 s.posts[id]={...s.posts[id],status:'Сверить канал'};save()
 const result=await api(p.method,body(p)).catch(()=>null)
 if(!result)return send('Нет подтверждения от Telegram. Проверьте канал вручную. Повтор заблокирован.')
 s.posts[id].status='Отправлено';s.posts[id].message=result.message_id;save()
 return send('Опубликовано https://t.me/moitravels/'+result.message_id+'\n/menu')
}
const me=await api('getMe')
if(me.username!==username)throw Error('Incorrect bot')
const chat=await api('getChat',{chat_id:channel})
if(chat.id!==channelId||chat.type!=='channel')throw Error('Channel mismatch')
console.log('Ready',queue.length)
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
