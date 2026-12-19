import {moscow,expire as day} from './dates.mjs'
import {createHash} from 'node:crypto'
export const feeds={atorus:'АТОР',tourdom:'ТурДом',leveltravel:'Level.Travel',funsuntravel:'FUN&SUN',travelata:'Travelata'}
const news=new Set(['atorus','tourdom'])
const places=[
 ['Египет',/егип|шарм[- ]|хургад|макади|марса.алам/i],
 ['Турция',/турци|антал|кемер|белек|алан[ьи]|стамбул/i],
 ['ОАЭ',/оаэ|эмират|дуба[йея]|шардж|абу.даби/i],
 ['Мальдивы',/мальдив/i],['Вьетнам',/вьетнам|нячанг|фукуок/i],
 ['Таиланд',/таиланд|пхукет|паттай|самуи/i],['Китай',/хайнан|кита[йея]|санья/i],
 ['Индонезия',/бали(?![а-я])|индонези/i],['Катар',/катар|дох[аеу]/i],
 ['Шри-Ланка',/шри.ланк/i],['Тунис',/тунис/i],['Сочи',/сочи|адлер/i],['Байкал',/байкал/i],
 ['Россия',/карели|крым|алта[ей]|калининград|дагестан|камчатк/i]
]
const decode=t=>t.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(_,k)=>{
 if(k[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[k]||' '
 const n=Number(k.slice(1).replace(/^x/i,'0x'))
 return n>0&&n<=0x10ffff?String.fromCodePoint(n):' '
})
export function parseFeed(name,html,now){
 if(!Object.hasOwn(feeds,name))throw Error('Unknown source')
 const out=new Map()
 for(const b of html.split('data-post="').slice(1)){
   const key=b.split('"',1)[0]
   if(!key.startsWith(name+'/')||!/^\w+\/\d+$/.test(key))continue
   const time=Date.parse(b.match(/<time[^>]*datetime="([^"]+)"/)?.[1])
   if(!Number.isFinite(time)||time>now||now-time>=day*2)continue
   const raw=b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)<\/div>/s)?.[1]
   if(!raw)continue
   const text=decode(raw.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'')).replace(/[\u0000-\u0009\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim()
   if(text.length<35||/реклама|erid|промокод|розыгрыш|адвент|дайджест|ваканси|предсказани|вебинар/i.test(text))continue
   const lead=text.slice(0,350)
   const area=places.map(([label,re])=>[label,lead.search(re)]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1])[0]?.[0]
   const format=/₽|рубл|руб\./i.test(text)?'цены':/подборк|топ.\d/i.test(text)?'подборка':/отел|resort/i.test(text)?'отель':'обзор'
   const first=text.split(/\n|(?<=[.!?])\s/)[0].replace(/^[^А-Яа-яЁёA-Za-z0-9]+/u,'').trim()
   const headline=first.length>=20&&first.length<=150&&first.split(/\s+/).length<=18&&!/[@#<>\/?=]|https?|t\.me|\w+\.\w{2,}|₽|рубл|скидк|срочно|подпиш|нажми|проголос|читайте|переходи/i.test(first)?first:''
   out.set(key,{name,key,time,area,format,headline,lead,news:news.has(name)})
 }
 return [...out.values()]
}
export async function collect(now){
 const failed=[],rows=[]
 await Promise.all(Object.keys(feeds).map(async name=>{
   try{
     const res=await fetch('https://t.me/s/'+name,{redirect:'error',signal:AbortSignal.timeout(14000)})
     if(!res.ok)throw Error('HTTP')
     const chunks=[]
     let size=0
     for await(const part of res.body){
       size+=part.length
       if(size>2500000)throw Error('Size')
       chunks.push(part)
     }
     const html=Buffer.concat(chunks).toString()
     if(!html.includes('data-post="'+name+'/')||!html.includes('tgme_widget_message_text'))throw Error('Missing feed')
     rows.push(...parseFeed(name,html,now))
   }catch{failed.push(name)}
 }))
 return {rows:rows.sort((a,b)=>b.time-a.time||a.key.localeCompare(b.key)),failed}
}
const topics=[
 ['Отмена рейса',/отмен.{0,50}рейс|рейс.{0,65}отмен|снял.{0,15}рейс/i,'✈️ Что делать с планами на отпуск, если рейс отменили?', 'Сначала сверьте название перевозчика, номер рейса и дату в своей маршрутной квитанции. По одному названию курорта нельзя понять, касается ли новость вашей семьи.\n\nЕсли отпуск ещё на этапе планирования, откройте расписание на сайте перевозчика в обе стороны. Перед бронированием отеля с жёсткими условиями отмены посмотрите, есть ли запасной маршрут и во сколько он обойдётся на всех.'],
 ['Поезд',/поезд(?!к)|железнодорож|ржд/i,'🚆 Какое купе выбрать для поездки с ребёнком?', 'Откройте схему именно вашего вагона. Сначала найдите свободные места рядом, потом посмотрите, где двери, туалеты и место для багажа.\n\nИ проверьте время прибытия. Если поезд приходит рано утром, удобно ли будет ждать заселения с чемоданами?'],
 ['Выставка',/выставк|музе[йея]/i,'🖼 В музей с ребёнком и одной маленькой задачей', 'Предложите ребёнку выбрать один экспонат, который он показал бы лучшему другу. В конце прогулки поменяйтесь ролями. Пусть ребёнок проведёт вас по залу к своей находке и объяснит выбор.\n\nПеред выходом уточните часы работы и нужна ли запись на выбранный сеанс.'],
 ['Перелёт',/рейс|авиакомпан|перел[её]т|вылет|аэропорт/i,'✈️ Сколько отпуска останется после дороги?', 'Попробуйте посчитать дорогу до первой ночи в отеле. К времени в воздухе добавьте путь до аэропорта, ожидание вылета, получение багажа и трансфер.\n\nЕсли выбираете между двумя рейсами, запишите рядом время, когда ребёнок наконец окажется в кровати. Какой вариант выбрали бы после такого сравнения?'],
 ['Трансфер',/трансфер|аренд.{0,15}машин|такси|парковк/i,'🚗 Что написать в отель перед поездкой с ребёнком?', '«Здравствуйте! Мы прилетаем в [время], нас двое взрослых и ребёнок. С собой коляска и два чемодана. Подскажите, сколько займёт дорога до отеля, есть ли остановки по пути и можно ли заранее заказать детское кресло нужного размера?»\n\nДобавьте рост и вес ребёнка. Попросите указать итоговую цену за всю семью и место встречи.'],
 ['Маршрут',/маршрут|экскурси|достопримечательн/i,'🗺 Один день, три желания', 'Каждый в семье выбирает по одному месту для прогулки. Отметьте их на карте и посмотрите, сколько времени уйдёт на переезды.\n\nЕсли маршрут пересекает город трижды, оставьте самую желанную точку. Остальным предложите выбрать кафе и место для остановки по пути. Кому у вас достаётся право первой остановки?'],
 ['Отель',/отел|гостиниц|заселени|номерн|турист.{0,20}ночь/i,'🏨 Три скриншота, которые пригодятся на стойке регистрации', 'Сохраните в телефоне подтверждение с категорией номера и составом гостей, ответ отеля о дополнительной кровати и точку на карте с адресом нужного корпуса.\n\nОтдельно проверьте дату заезда, если прилетаете после полуночи. Напишите отелю местное время прибытия и попросите подтвердить, с какого часа вас ждут.'],
 ['Пляж',/пляж|побереж|курорт|остров/i,'🏖 Как выбрать пляж для всей семьи за один вечер', 'Откройте свежие фотографии гостей. Попробуйте найти на них путь от корпуса до воды, место в тени и вход в море.\n\nЕсли виден только красивый вид сверху, попросите у отеля короткое видео с уровня берега. Что первым делом смотрите вы?'],
 ['Семья',/дет[ияе]|реб[её]н|семейн/i,'🎒 Что спросить у ребёнка до бронирования?', 'Покажите два отеля без названий. Пусть ребёнок выберет фотографию, на которой ему хочется оказаться прямо сейчас. Спросите, что именно понравилось.\n\nВдруг всё дело в горке? Тогда стоит заранее уточнить, работает ли она в ваши даты и подходит ли по росту.'],
 ['Бюджет',/стоимост|дорожа|дешев|цен[аыу]/i,'🧮 Во сколько обойдётся один день на месте?', 'Положите рядом два варианта поездки. Для каждого к цене тура прибавьте расходы на всю семью, которые не вошли в пакет. Например, питание, багаж и трансфер.\n\nРазделите итог на число полных дней, которые проведёте на месте. Сохранилась ли разница в цене?']
]
const avoid=/здоров|декларац|разрешени|документ|лекарств|страхов|санкци|погиб|авари|теракт|чс\b|пожар|катастроф|шторм|отрав|эпидеми|визн|виз[аыу]|границ|закон|банк|пострадал|войн|атак|опасно|запрет|трагеди|эвакуац|взрыв|крушени|задержан/i
const source=r=>'https://t.me/'+r.key
const signature=t=>createHash('sha256').update(t).digest('hex').slice(0,14)
function counts(rows,key){
 const map=new Map()
 for(const r of rows)if(r[key])map.set(r[key],(map.get(r[key])||0)+1)
 return [...map].sort((a,b)=>b[1]-a[1])
}
const angles={
 'Египет':['Заход в море','Как пройти к воде с ребёнком? Есть ли песчаный участок и можно ли обойтись без понтона?'],
 'Турция':['Что работает в ваши даты','Какие бассейны, горки и детские площадки будут открыты именно в неделю поездки?'],
 'Мальдивы':['Путь до острова','Как мы попадём на остров с нашего рейса? Сколько стоит дорога туда и обратно для всех троих?'],
 'ОАЭ':['Дорога к пляжу','Можно ли добраться до пляжа с коляской пешком? Когда уходит последний автобус обратно?'],
 'Таиланд':['Прогулка до ужина','Есть ли рядом кафе, до которого можно дойти с коляской без перехода оживлённой дороги?'],
 'Вьетнам':['Где жить у моря','Как добраться от номера до пляжа? Есть ли переход через дорогу, ступени или крутой спуск?'],
 'Китай':['Семейный номер','Можно ли получить схему спальных мест и фотографию дополнительной кровати в разложенном виде?'],
 'Индонезия':['Отель и прогулки','Сколько идти от виллы до ближайшего кафе и есть ли тротуар по пути?'],
 'Сочи':['Обратный путь','Какой перепад высоты между пляжем и корпусом? Есть ли подъёмник и когда он работает?']
}
const alternate=[
 ['Поздний вылет','До какого часа можно остаться в номере в последний день? Сколько стоит продление и где переодеться перед выездом?'],
 ['Ранний заезд','Мы приедем утром. Можно ли позавтракать и воспользоваться душем до заселения? Что из этого платно?'],
 ['Сон ребёнка','Можно ли заранее выбрать корпус вдали от музыки и попросить плотные шторы в номере?'],
 ['Ужин в день прилёта','Если прилетим после закрытия ресторана, можно ли заранее заказать ужин и сколько это будет стоить?'],
 ['Дорога с коляской','Есть ли путь от номера до ресторана без ступеней и хватит ли места в лифте для коляски?']
]
export function build({rows,failed},past,now,channel){
 const rivals=rows.filter(r=>!r.news),press=rows.filter(r=>r.news)
 const drafts=[],seen=new Set(past.flatMap(p=>p.keys))
 const recent=key=>past.some(p=>p.angle===key&&now-p.created<day*6)
 const make=(key,title,angle,refs,text,note)=>{
   drafts.push({id:'rad'+signature(key),title,angle,keys:refs.map(r=>r.key),created:now,
    until:Math.min(...refs.map(r=>r.time))+2*day,radar:true,method:'sendMessage',
    body:{chat_id:channel,text,link_preview_options:{is_disabled:true}},note:note+'\n\n—— Текст поста ——\n\n'})
 }
 const fresh=r=>!seen.has(r.key)&&now-r.time<day*1.5&&!avoid.test(r.lead)
 for(const r of press.filter(fresh)){
   if(!r.headline||/^(?:видео|фото|смотрите|напоминаем)/i.test(r.headline))continue
   const topic=topics.find(([,re])=>re.test(r.headline))
   if(!topic||recent(topic[0])||past.some(p=>p.headline===signature(r.headline.toLowerCase())))continue
   const [label,,title,body]=topic
   const text=title+'\n\n'+feeds[r.name]+' · '+moscow(r.time).slice(0,10).split('-').reverse().join('.')+'\n«'+r.headline.replace(/[«»]/g,'"')+'»\n'+source(r)+'\n\n'+body
   make(r.key,'📰 '+label,label,[r],text,'Редакции · сверьте заголовок и актуальность события перед публикацией.')
   drafts.at(-1).headline=signature(r.headline.toLowerCase())
   break
 }
 for(const [area] of counts(rivals.filter(fresh),'area')){
   if(past.some(p=>p.area===area&&now-p.created<day*3))continue
   const refs=rivals.filter(r=>fresh(r)&&r.area===area).filter((r,i,a)=>a.findIndex(x=>x.name===r.name)===i)
   const pair=[angles[area],...alternate].find(a=>a&&!recent(a[0]))
   if(!pair)continue
   const [title,question]=pair
   const text='📍 '+area+' · '+title+'\n\nВыбираете между двумя отелями для поездки с ребёнком? Отправьте обоим один и тот же вопрос.\n\n«'+question+'»\n\nСравните ответы до бронирования. Если важная для вас услуга доступна только по запросу, попросите подтвердить её письменно на ваши даты.'
   make(refs[0].key,'💡 '+area,title,refs,text,'Редакции · повод для темы, в пост не попадёт\n'+refs.map(r=>feeds[r.name]+' · '+r.format+' · '+source(r)).join('\n'))
   drafts.at(-1).area=area
   break
 }
 const list=Object.keys(feeds).filter(n=>!news.has(n)).map(name=>{
   const items=rivals.filter(r=>r.name===name)
   const top=counts(items,'area').slice(0,2).map(([v,n])=>v+' ×'+n).join(', ')
   const formats=counts(items,'format').map(([v,n])=>v+' '+n).join(', ')
   return feeds[name]+' · '+(failed.includes(name)?'нет доступа':items.length?[top,formats,source(items[0])].filter(Boolean).join(' · '):'нет подходящих постов')
 })
 const brief=['🗞 Обзор редакции · '+moscow(now).slice(0,16).replace('T',' ')+' мск',
 'Последние доступные публикации за 48 часов. После фильтрации — новостей '+press.length+', постов конкурентов '+rivals.length+'.',
 ...list,...press.filter(r=>r.headline&&!avoid.test(r.lead)).slice(0,3).map(r=>feeds[r.name]+' · '+r.headline+'\n'+source(r)),
 failed.length?'Не ответили: '+failed.map(n=>feeds[n]).join(', '):''].filter(Boolean).join('\n\n')
 return {brief,drafts}
}
export function due(state,now){
 const local=moscow(now),hour=Number(local.slice(11,13))
 if(state.paused||state.radarOff||hour<9||hour>=22)return false
 const slot=local.slice(0,10)+(hour<16?'am':'pm')
 return state.newsSlot!==slot&&(!state.nextTry||now>=state.nextTry)
}
