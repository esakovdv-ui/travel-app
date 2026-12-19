import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze,mergeStats,observations} from './audience.mjs'
import {issue} from './writer.mjs'
import {expire as day} from './dates.mjs'
const now=Date.parse('2026-12-17T12:00:00Z')
const html='<div data-post="moitravels/1"><div class="tgme_widget_message_text">Куда сходить в выходные</div><time datetime="2026-12-16T11:40:00Z"></time><span class="tgme_widget_message_views">120</span><span class="tgme_reaction"><i><b>❤</b></i>3</span><span class="tgme_reaction"><i>🔥</i>4</span>'
test('only channel posts, sum counters, lock first-day sample',()=>{
 const rows=observations(html,now),s={}
 assert.equal(rows[0].reactions,7)
 assert.deepEqual(observations(html.replace('moitravels','fake'),now),[])
 mergeStats(s,rows,now)
 mergeStats(s,[{...rows[0],views:300}],now+day)
 assert.equal(s.posts[1].first.views,120)
 assert.equal(s.posts[1].views,300)
 assert.equal(analyze(s,now+day).winners.length,0)
})
test('archive excluded from ranking, require at least three examples per group',()=>{
 const s={},rows=Array.from({length:6},(_,id)=>({id,time:now-day,category:id<3?'A':'B',views:100,reactions:id}))
 mergeStats(s,[...rows.slice(0,5),{...rows[5],time:now-120*day}],now)
 assert.equal(analyze(s,now).winners.length,0)
 mergeStats(s,[rows[5]],now)
 assert.equal(analyze(s,now).winners[0].category,'B')
})
test('fixed destination and method, no metadata in publication, rejects stale or duplicate',()=>{
 const draft={day:'2026-12-17',posts:[{title:'Post',text:'Текст '.repeat(30),basis:'Редакционные источники',chat_id:100,method:'sendPoll'}]}
 const items=issue(draft,now,'@test')
 assert.equal(items[0].method,'sendMessage')
 assert.equal(items[0].body.chat_id,'@test')
 assert(!JSON.stringify(items[0].body).includes('Редакционные'))
 assert.throws(()=>issue(draft,now,'@test',items))
 assert.throws(()=>issue(draft,now+day,'@test'))
})
