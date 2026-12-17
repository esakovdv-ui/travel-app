import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseFeed,build,due} from './radar.mjs'
const now=Date.parse('2026-12-17T09:00:00+03:00')
const html=(name,text,age=1,id=123)=>'<div data-post="'+name+'/'+id+'"><div class="tgme_widget_message_text js-message_text" dir="auto"><b>'+text+'</b><br/>Пример текста для проверки фильтрации.</div><time datetime="'+new Date(now-age*3600000).toISOString()+'"></time></div>'
const lead='Из Москвы отменили рейсы на Мальдивы до запуска'
const rows=['atorus','leveltravel','travelata'].flatMap(n=>parseFeed(n,html(n,n==='atorus'?lead:'Египет сейчас от 29 000 ₽ <a href="https://example.com">Подробнее</a>'),now))
test('fixed source, time window and ad filter',()=>{
 assert.equal(rows.length,3)
 for(const h of [html('other',lead),html('atorus',lead,49),html('atorus',lead,-1),html('atorus',lead+' erid=123')])assert.deepEqual(parseFeed('atorus',h,now),[])
 assert.throws(()=>parseFeed('fake','',now))
})
test('source attributed, competitor links private, no duplicate posts',()=>{
 const {brief,drafts}=build({rows,failed:['tourdom']},[],now,'@test')
 assert.equal(drafts.length,2)
 assert.match(brief,/ТурДом/)
 assert.match(drafts[0].body.text,/t.me\/atorus\/123/)
 assert.match(drafts[0].body.text,/номер рейса/)
 assert.match(drafts[1].note,/travelata\/123/)
 assert.doesNotMatch(drafts[1].body.text,/₽|https|Подробнее|Travelata/)
 assert.equal(build({rows,failed:[]},drafts,now,'@test').drafts.length,0)
 assert(drafts.every(p=>p.until>now&&p.until<=now+48*3600000))
})
test('stale, sensitive or unrelated items cannot seed drafts',()=>{
 const data=['В Москве прошёл чемпионат мира по шахматам','В аэропорту случилась авария','Рейс из Москвы https://example.com'].flatMap(t=>parseFeed('atorus',html('atorus',t),now))
 assert.equal(build({rows:data,failed:[]},[],now,'@test').drafts.length,0)
})
test('Moscow slots, pause and retry',()=>{
 assert(due({},now))
 for(const s of [{paused:true},{radarOff:true},{newsSlot:'2026-12-17am'},{nextTry:now+1}])assert(!due(s,now))
 assert(due({newsSlot:'2026-12-17am'},now+7*3600000))
 assert(!due({},now-1));assert(!due({},now+13*3600000))
})
