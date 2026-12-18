const seoEsc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const seoNav=()=>`<button aria-current="${page===16}" onclick="go(16)"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg>SEO</button>`
function seoAudit({rows,time}){
 const unique=(r,k)=>r[k].length===1&&!!r[k][0]&&rows.filter(x=>x[k][0]===r[k][0]).length===1
 const list=rows.map(r=>{
  const incoming=rows.filter(x=>x.links.includes(r.path))
  const checks=[
   ['HTTP 200',r.status===200,'Ошибка ответа сервера'],
   ['Canonical',r.canon,'Проверьте основной адрес'],
   ['Без noindex',r.allowed,'Индексация запрещена'],
   ['Один H1',r.h1.length===1&&!!r.h1[0],'Проверьте H1'],
   ['Уникальный title',unique(r,'title'),'Проверьте title'],
   ['Уникальное описание',unique(r,'description'),'Проверьте описание'],
   ['Входящие ссылки',incoming.length>0,'Добавьте внутреннюю ссылку'],
   ['Title до 65 знаков',!!r.title[0]&&r.title[0].length<=65,'Длинный title']]
  const tech=[checks[0],checks[1],checks[2],checks[6]]
  const content=checks.slice(3,6)
  return {...r,incoming,checks,tech,content,errors:[...tech,...content].filter(c=>!c[1]),warn:!!r.title[0]&&!checks[7][1]}
 })
 const group=key=>{
  const all=list.flatMap(r=>r[key])
  const passed=all.filter(c=>c[1]).length
  return {passed,total:all.length,percent:seoPercent(passed,all.length)}
 }
 return {list,tech:group('tech'),content:group('content'),warn:list.filter(r=>r.warn).length,
  date:new Date(time).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
}
function seoPercent(n,d){
 return d?(100*n/d).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'—'
}
function seoTopTen(source){
 const q=source?.queries?.filter(r=>Number.isFinite(r[1])&&r[1]>0)
 if(!q?.length||source.queryError||!source.dates?.length)return '—'
 return q.filter(r=>r[1]<=10).length+' из '+q.length
}
function seoMentions(geo){
 const rows=geo?.rows?.filter(r=>typeof r[1]==='boolean')
 return rows?.length?rows.filter(r=>r[1]).length+' из '+rows.length:'—'
}
function seoCards(){
 const {tech,content,warn}=seoNow
 const {search,geo}=seoFeed
 const audit=(title,g,caption,i)=>`<button onclick="seoPick(${i})"><strong>${title}</strong>
 <b>${g.percent}</b><span>${g.passed} из ${g.total} проверок</span><small>${caption}</small></button>`
 return `<div class="seoTop">
 ${audit('Техническое состояние',tech,'HTTP, canonical, noindex и ссылки',3)}
 ${audit('Качество контента',content,'H1, title и описание',4)}
 <button onclick="seoSwitch(1)"><strong>Видимость в поиске</strong>
 ${['ya','gg'].map((k,i)=>`<span class="seoRankLine">${i?'Google':'Яндекс'} <em>${seoTopTen(search[k])}</em></span>`).join('')}
 <small>Запросы в топ-10 за 7 дней</small></button>
 <button onclick="seoSwitch(3)"><strong>Видимость в ИИ</strong><b>${seoMentions(geo)}</b>
 <span>Ответы с упоминанием</span><small>${geo.rows.length?seoEsc(geo.engine+' · '+geo.date):'Замеров пока нет'}</small></button></div>
 <div class="seoActions"><button onclick="seoRules()">Как считаем</button>
 <span>${warn?'Title длиннее 65 знаков · '+warn+' из '+seoNow.list.length+' стр. · без штрафа':'Длина title не влияет на оценку'}</span>
 <button onclick="seoPick(1)">Разобрать замечания</button></div>`
}
let seoSecond=location.hash==='#seo-online'
let seoFeed,seoData,seoOld,seoNow,seoHost
function seoDomain(second){
 seoSecond=second
 seoFeed=second?seoRoot.online:seoRoot
 seoData=seoFeed.audits
 ;[seoOld,seoNow]=seoData.map(seoAudit)
 seoHost=second?'online.mosgortur.ru':'motrip.ru'
 seoFilter=0
}
function seoChange(second){
 seoDomain(second)
 history.replaceState(null,'',second?'#seo-online':'#seo')
 seoRender()
}
window.addEventListener('hashchange',()=>{
 if(['#seo','#seo-online'].includes(location.hash)){
  if(dirty){history.replaceState(null,'','#report');return}
  seoDomain(location.hash==='#seo-online')
  go(16)
 }
})
let seoFilter=0
seoDomain(seoSecond)
function seoRender(){
 const {list,date}=seoNow
 const flagged=list.filter(x=>x.errors.length||x.warn)
 const filters=[['Все страницы',list],['Проверить',flagged],['Без замечаний',list.filter(x=>!flagged.includes(x))],['Техника',list.filter(x=>x.tech.some(c=>!c[1]))],['Контент',list.filter(x=>x.content.some(c=>!c[1]))],['Длина title',list.filter(x=>x.warn)]]
 $('main').innerHTML=`<div id="seo">${heading('SEO <select aria-label="Сайт для аудита" onchange="seoChange(this.value===&quot;online&quot;)"><option value="main" '+(!seoSecond?'selected':'')+'>motrip.ru</option><option value="online" '+(seoSecond?'selected':'')+'>online.mosgortur.ru</option></select>',`<div class="line"><small>Аудит · ${date} мск</small><button class="primary" onclick="seoCompare()">Было и стало</button></div>`)}
 ${seoCards()}
 <div class="seoMenu">${['Аудит','Позиции и трафик','Wordstat','GEO','Советы ИИ'].map((label,i)=>`<button aria-pressed="${i===seoView}" onclick="seoSwitch(${i})">${label}</button>`).join('')}</div>
 ${seoFeed.stale?`<p class="attention">${seoFeed.delay?'Сервер не дождался ответа сайта.':'Сервер не завершил обход.'} Попытка · ${new Date(seoRoot.time).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} мск. Показан последний успешный замер.</p>`:''}
 <div id="seoPanel">${seoView?seoPanelContent():`<div class="seoHead"><h2>Страницы сайта</h2><div>${filters.map(([label,arr],i)=>`<button aria-pressed="${seoFilter===i}" onclick="seoPick(${i})">${label} ${arr.length}</button>`).join('')}</div></div>
 <div class="seoList"><div class="seoRow seoLabels"><span>Страница</span><span>Техника</span><span>Контент</span><span>Что проверить</span></div>
 ${[...filters[seoFilter][1]].sort((a,b)=>b.errors.length-a.errors.length||b.warn-a.warn||(b.title[0]||'').length-(a.title[0]||'').length).map(r=>{
 const problem=seoFilter===5?'Title · '+r.title[0].length+' зн.':(seoFilter===4?r.content.find(c=>!c[1]):r.errors[0])?.[2]||(r.warn?'Title · '+r.title[0].length+' зн.':'Всё в порядке')
 return `<details><summary class="seoRow"><span><b>${seoEsc(r.h1[0]||"Нет H1")}</b><small>${seoEsc(r.path)}</small></span><span>${r.tech.filter(c=>c[1]).length}/4</span><span>${r.content.filter(c=>c[1]).length}/3</span><span class="${r.errors.length?'bad':r.warn?'attention':'pass'}">${problem}</span></summary>
 <div class="seoDetail"><div><small>Предпросмотр · поисковик может изменить текст</small><h3>${seoEsc(r.title[0]||'Без заголовка')}</h3>${seoEsc(r.description[0]||'Без описания')}
 ${r.warn?'<p>Проверьте, помещается ли главное в начало заголовка. 65 знаков — внутренний ориентир.</p>':''}
 <a target="_blank" rel="noreferrer" href="https://${seoHost}${seoEsc(r.path)}">Открыть страницу</a><p><b>Совет ИИ</b> · ${seoEsc(seoAdvice(r))}</p></div>
 <div>${r.checks.map(([k,v])=>`<div class="${v?'pass':'attention'}">${v?'✓':'!'}　${k}</div>`).join('')}
 <details><summary>Входящие ссылки · ${r.incoming.length}</summary>${r.incoming.map(x=>`<a href="https://${seoHost}${seoEsc(x.path)}" target="_blank" rel="noreferrer">${seoEsc(x.path)}</a>`).join('<br>')}</details></div></div></details>`
 }).join('')||'<p>Нет страниц для этого фильтра.</p>'}</div>
 `}</div><footer>Обновление на сервере ежедневно в 08:15 мск · У Wordstat и GEO свои даты замеров.</footer></div>`
}
function seoPick(i){seoView=0;seoFilter=i;seoRender();document.querySelector('.seoHead').scrollIntoView({block:'start'});document.querySelector('.seoHead [aria-pressed=true]').focus({preventScroll:true})}
function seoRules(){
 show(`<h2>Как считаем</h2>
 <p><b>Техника.</b> На каждой странице проверяем HTTP 200, совпадение canonical с адресом, отсутствие noindex и ссылку с другой страницы из карты сайта.</p>
 <p><b>Контент.</b> Проверяем один непустой H1, уникальные непустые title и description. Это проверка оформления HTML. Полезность текста нужно оценивать отдельно.</p>
 <p>Процент в каждой группе — доля успешных проверок по всем страницам. Длина title свыше 65 знаков не снижает оценку.</p>
 <p><b>Поиск.</b> Сколько запросов со средней позицией до 10 включительно среди запросов с известной позицией за последние 7 доступных дней. Яндекс и Google считаем отдельно.</p>
 <p><b>ИИ.</b> В скольких проверенных ответах встретился ${seoSecond?'домен online.mosgortur.ru':'бренд Motrip или его домен'}. Прочерк означает отсутствие замера. Ноль означает, что замер был.</p>`)
}
function seoCompare(){
 const same=seoData[0].time===seoData[1].time
 const rows=[['Техника',seoOld.tech.percent,seoNow.tech.percent],['Контент',seoOld.content.percent,seoNow.content.percent],
 ['Топ-10 Яндекса',seoTopTen(seoFeed.previous?.search?.ya),seoTopTen(seoFeed.search.ya)],
 ['Топ-10 Google',seoTopTen(seoFeed.previous?.search?.gg),seoTopTen(seoFeed.search.gg)],
 ['Ответы ИИ',seoMentions(seoFeed.previous?.geo),seoMentions(seoFeed.geo)]]
 show(`<h2>Было и стало</h2><p>${seoHost} · два последних снимка</p>
 <table class="seoCompare"><thead><tr><th>Показатель</th><th>Было</th><th>Стало</th></tr></thead><tbody>
 ${rows.map(([k,a,b],i)=>`<tr><td>${k}</td><td>${same&&i<2?'—':a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
 <p>Обходы · ${same?'один замер':seoOld.date+' и'} ${seoNow.date} мск.</p>
 <p>Поиск и ИИ обновляются отдельно. Прочерк означает, что нет данных.</p>`)
}
let seoView=0
function seoSwitch(i){
 seoView=i
 seoRender()
 const menu=document.querySelector('.seoMenu')
 menu.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 if(i||menu.getBoundingClientRect().top<0)menu.scrollIntoView({block:'start'})
}
const seoIdeas={
 '/':['Туры и отели с поиском по бюджету | Мои путешествия','Добавьте к бренду на главной два продукта, которые можно найти через форму.'],
 '/research':['Исследования цен на туры | Мои путешествия','Покажите период сбора цен и число вариантов у каждого исследования.'],
 '/research/egypt':['Хургада или Шарм в январе с ребёнком — сравнение цен','Дайте короткий вывод по одинаковым датам, перелёту и питанию. Укажите дату проверки цен.'],
 '/destinations':['Куда поехать отдыхать — страны и курорты | Мои путешествия','Сравните страны по сезону и времени в пути из Москвы.'],
 '/collections':['Подборки туров для семьи и на выходные | Мои путешествия','Вынесите в заголовок обе задачи путешественника.'],
 '/destinations/turkey':['Туры в Турцию — курорты и отели у моря | Мои путешествия','Для семей сравните Сиде и Белек по пляжам и трансферу. Уточните, что вход в воду зависит от отеля.'],
 '/destinations/egypt':['Туры в Египет — Шарм, Хургада и Марса-Алам | Мои путешествия','Из блока о зиме дайте ссылку на сравнение цен для семьи с ребёнком.'],
 '/destinations/thailand':['Туры в Таиланд — Пхукет, Паттайя и Самуи | Мои путешествия','Сопоставьте Пхукет и Паттайю в январе по пляжам, экскурсиям и времени до отеля.'],
 '/collections/with-children':['Отдых с детьми на море — семейные отели | Мои путешествия','Покажите, как проверить обогрев бассейна и работу детского клуба на даты поездки.'],
 '/collections/short-trips':['Куда поехать на 3–4 дня — туры на выходные | Мои путешествия','Сравните время в пути и число полных дней на месте с учётом рейсов.']
}
function seoAdvice(r){
 if(seoSecond&&r.path==='/'&&r.errors.length)return 'Сравните title главной с /partners и рекомендациями для туристов. Проверьте обычные ссылки на главную из меню и логотипа.'
 if(seoSecond&&r.title[0]===seoNow.list.find(x=>x.path==='/')?.title[0]&&r.path!=='/')return 'В исходном HTML указан title главной. Проверьте адрес в sitemap, ответ до запуска JavaScript и каноническую ссылку.'
 if(r.errors.length)return r.errors.map(c=>c[2]).join('. ')+'. После правки повторите проверку.'
 if(seoSecond){
 const tips={'/kids/':'Сравните смены по возрасту, датам, региону и возможности оплаты сертификатом.','/tours/':'Сгруппируйте туры по России по городу выезда и длительности.', '/hotels/':'Разделите условия бронирования с сертификатом и без него.', '/':'Свяжите разделы детского отдыха, семейных туров и инструкцию по сертификату.', '/family-tours/':'Явно отделите архив от доступных к бронированию программ.'}
 return tips[r.path]||'Проверьте, легко ли перейти от условий программы к выбору дат и бронированию.'
 }
 const idea=seoIdeas[r.path]
 if(!idea)return 'Проверьте соответствие заголовка запросу и добавьте ссылку на подходящий поиск.'
 return (r.warn||r.path==='/')&&idea[0]!==r.title[0]?'Вариант title — «'+idea[0]+'». '+idea[1]:idea[1]
}
const seoNum=n=>n==null?'—':Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2})
function seoEngine(name,source,limit){
 const {status,dates,values,queries=[]}=source
 const ranks=queries.filter(r=>Number.isFinite(r[1])&&r[1]>0)
 const href=name==='Яндекс'?`https://webmaster.yandex.ru/site/https:${seoHost}:443/efficiency/statistics/`:'https://search.google.com/search-console/performance/search-analytics?resource_id='+encodeURIComponent('https://'+seoHost+'/')
 const title=`<h2><a href="${href}" rel="noreferrer" target="_blank">${name}</a></h2><p>${seoEsc(status)}</p>`
 const counts=[3,10,30].map(n=>`<div>Топ-${n}<b>${ranks.length?ranks.filter(r=>r[1]<=n).length:'—'}</b></div>`).join('')
 if(!dates)return `<section>${title}<div class="seoRanks">${counts}</div><p>Показы и клики пока недоступны.</p></section>`
 const sum=(i,start)=>{const a=values.slice(start,start+7);return a.every(Boolean)?a.reduce((s,v)=>s+v[i],0):null}
 const trend=[0,1].map(i=>{
  const a=sum(i,0),b=sum(i,7)
  const peak=Math.max(1,...values.map(v=>v?.[i]||0))
  return `<p>${i?'Клики':'Показы'} за неделю · <b>${seoNum(b)}</b> · ранее ${seoNum(a)}</p><div class="seoTrend">${values.map((v,j)=>`<span title="${seoEsc(dates[j])} · ${seoNum(v?.[i])}" style="height:${v?Math.max(3,100*v[i]/peak):0}%;background:${j<7?'#aaa5e3':'#5543d9'}"></span>`).join('')}</div>`
 }).join('')
 return `<section>${title}<small>${seoEsc(dates[7])} — ${seoEsc(dates[13])} · до ${limit} запросов</small><div class="seoRanks">${counts}</div>
 ${trend}<details><summary>По дням · показы / клики</summary>${dates.map((d,i)=>`<p>${seoEsc(d)} · ${seoNum(values[i]?.[0])} / ${seoNum(values[i]?.[1])}</p>`).join('')}</details>
 <h3>Запросы и средняя позиция</h3>${ranks.length?ranks.map(([q,p])=>`<div class="seoPair"><span>${seoEsc(q)}</span><b>${seoNum(p)}</b></div>`).join(''):'Нет данных о позициях'}</section>`
}
function seoPanelContent(){
 const {demand,geo,search}=seoFeed
 if(seoView===1)return `<div class="seoCols">${seoEngine('Яндекс',search.ya,100)}${seoEngine('Google',search.gg,1000)}</div><p>Позиции считаются по запросам из API за последнюю доступную неделю. Топ-30 включает топ-10 и топ-3. Прочерк означает, что данных нет или период неполный.</p>`
 if(seoView===2){
 const data=[...demand.rows].sort((a,b)=>b[1]-a[1])
 return `<section><h2>Спрос по России · Wordstat</h2><p>${seoEsc(demand.period)} · все устройства · ${demand.auto?'API':'сохранённый замер'}</p>
 ${data.map(([q,n])=>`<div class="seoPair"><a target="_blank" rel="noreferrer" href="https://wordstat.yandex.ru/?pageType=top-queries&regions=225&query=${encodeURIComponent(q)}">${seoEsc(q)}</a><div class="seoMeter"><div style="width:${100*n/Math.max(1,data[0][1])}%"></div></div><b>${seoNum(n)}</b></div>`).join('')}
 <p>Это рыночный спрос по теме сайта. Фразы пересекаются. Частотность нельзя суммировать или считать числом покупателей.</p></section>`
 }
 if(seoView===3&&seoSecond&&!geo.rows.length)return `<section><h2>Упоминания online.mosgortur.ru</h2><p>Замеров по этому домену пока нет. Упоминание организации без ссылки на витрину не подтверждает цитирование сайта.</p>${['Где найти детский лагерь по сертификату в Москве?','Как забронировать семейный отдых по сертификату МОСГОРТУР?','Где выбрать детский лагерь дневного пребывания в Москве?'].map(q=>`<div class="seoItem"><a href="https://ya.ru/search/?lr=213&text=${encodeURIComponent(q)}" target="_blank" rel="noreferrer">${q}</a></div>`).join('')}</section>`
 if(seoView===3)return `<section><h2>Упоминания ${seoHost} · ${seoMentions(geo)}</h2><p>${seoEsc(geo.engine)} · ${seoEsc(geo.date)} · ${geo.auto?'API':'ручной замер'}</p>
 ${geo.rows.map(([q,hit,sites])=>`<div class="seoItem"><b>${seoEsc(q)}</b><p>${hit?'Есть упоминание или ссылка':'Упоминаний не найдено'} · <a target="_blank" rel="noreferrer" href="https://ya.ru/search/?lr=213&text=${encodeURIComponent(q)}">Проверить в Яндексе</a></p><small>Примеры источников · ${seoEsc(sites.join(', ')||'нет ссылок')}</small></div>`).join('')}
 <p>Проверяем название бренда и домен в ответе. Это выборка вопросов, ответы могут меняться.</p></section>`
 return `<section><h2>Рекомендации по страницам</h2><p>Редакторские варианты ИИ от 18.12.2026. Список учитывает текущие ошибки и длину title. Изменения на сайт не вносятся.</p>
 ${[...seoNow.list].sort((a,b)=>b.errors.length-a.errors.length||b.warn-a.warn).map(r=>`<div class="seoItem"><a href="https://${seoHost}${seoEsc(r.path)}" target="_blank" rel="noreferrer"><b>${seoEsc(r.h1[0]||"Нет H1")}</b></a><p>${seoEsc(seoAdvice(r))}</p><small>Сейчас · ${seoEsc(r.title[0]||'нет title')}</small></div>`).join('')}</section>`
}
