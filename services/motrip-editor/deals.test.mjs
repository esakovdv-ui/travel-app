import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searches,rank,pick,draft,valid,expire} from './deals.mjs'
const now=Date.parse('2026-12-17T18:12:34+03:00')
const q=searches(now)[0]
const hotels=[90000,100000,100000,110000,120000,130000].map((price,id)=>({
 hotel:{link:'/hotels/'+(id+1)+'-Example',name:'Example '+id,id:id+1,city:'A',rating:8,stars:5,reviews_count:20},
 min_price_nights:7,min_price_start_date:q.start,pansion_prices:{AI:price},availability:{flight:'lots',hotel:'n/a'}
}))
const list=(rows=hotels)=>rank(q,{complete:true,search_type:'package',hotels:rows})
test('compares only distinct matching AI hotels',()=>{
 const rows=list([...hotels,hotels[0]])
 assert.equal(rows.length,1);assert.equal(rows[0].median,105000);assert.equal(rows[0].percent,14)
 for(const change of [{min_price_nights:8},{min_price_start_date:q.end},{pansion_prices:{BB:1}},{surcharge:500},{availability:{}},{hotel:{...hotels[0].hotel,city:'B'}}])
 assert.equal(list([{...hotels[0],...change},...hotels.slice(1)]).length,0)
 assert.throws(()=>rank(q,{complete:false}))
})
test('no repeat, expired, missing or repriced deal',()=>{
 const rows=list(),p=draft(rows[0],now,'@example')
 assert.equal(pick(rows,[p],now),undefined)
 assert.equal(pick(rows,[p],now+7*expire),rows[0])
 assert(valid(p,rows,now));assert(!valid(p,rows,now+expire))
 assert(!valid(p,[],now));assert(!valid(p,[{...rows[0],price:89999}],now))
 assert(!p.body.text.includes('медиан'))
 const url=new URL(p.body.reply_markup.inline_keyboard[0][0].url)
 assert.equal(url.searchParams.get('kids_ages'),'7')
 assert.equal(url.searchParams.get('start_date'),'2027-01-21')
})
import {targets,record,eligible,trend,identity} from './history.mjs'
test('fixed departures, exact calendar baselines and no mixing of different offers',()=>{
 const d=list()[0], history={}
 assert.deepEqual(targets(now+14*expire)[2][0],q)
 assert.deepEqual(targets(now+7*expire)[1][0],q)
 record(history,[{...d,price:110000}],now)
 record(history,[{...d,price:100000}],now+7*expire)
 record(history,[d],now+14*expire)
 assert.deepEqual(d.changes.map(c=>c.delta),[10000,20000])
 assert(eligible({...d,percent:1}))
 assert.match(trend(d),/14 дней/)
 assert.match(draft(d,now+14*expire,'@example').body.text,/снизилась/)
 const other={...d,q:{...q,start:'2027-01-22'}}
 record(history,[other],now+14*expire)
 assert.equal(other.changes.length,0)
 assert.notEqual(identity(other),identity(d))
 record(history,[d],now+15*expire)
 assert.equal(d.changes.length,0)
 assert(!draft(d,now+15*expire,'@example').body.text.includes('снизилась'))
 assert.equal(Object.keys(history).length,3)
})
import {gallery,hotelURL} from './gallery.mjs'
test('direct hotel caption, same family and hotel only',()=>{
 const d=list()[0],{body}=draft(d,now,'@example')
 const e=body.entities[0],url=new URL(e.url)
 assert.equal(url.origin,'https://mytrip.mosgortur.ru')
 assert.equal(url.pathname,d.link)
 assert.equal(url.searchParams.get('kids'),'1')
 assert.equal(body.text.slice(e.offset,e.offset+e.length),'Посмотреть отель и цены на эти даты →')
 for(const link of ['/hotels/2-Example','//external','/hotels/1-A?x=1'])assert.throws(()=>hotelURL({...d,link},'test'))
 const params={start_date:q.start,nights:{from:7,to:7},adults:2,kids:{count:1,ages:[7]},from:{city:{name_en:'Moscow'}},search_type:'package'}
 const img=(id,hotel_id=1)=>({id,hotel_id,enabled:true,file:{webp_x900:{url:'https://img.cdn.level.travel/hotels/1/'+id+'.webp'},webp_x620:{url:'small'+id}}})
 const page=()=> 'window.HOTEL_DATA='+JSON.stringify({HOTEL:{id:1},SEARCH_PARAMS:params})+';window.SEARCH_PARAMS=<script data-component-name="Hotels">'+JSON.stringify({hotel:{id:1,images:[img(1),img(2),img(3,2),img(2),img(4)]}})+'</script>'
 d.photos=['small1']
 assert.deepEqual(gallery(page(),d,[4]).map(x=>x.split('/').pop()),['4.webp','2.webp'])
 params.kids.ages=[8]
 assert.throws(()=>gallery(page(),d))
})
test('two adults have independent history, caption, URL and recheck',()=>{
 const d=list()[0],pair={...d,q:{...d.q,pair:true}}
 const p=draft(pair,now,'@test'),url=new URL(p.body.entities[0].url)
 assert.notEqual(identity(pair),identity(d))
 assert.equal(url.searchParams.get('kids'),'0')
 assert.equal(url.searchParams.has('kids_ages'),false)
 assert.match(p.body.text,/на двоих/)
 assert(!p.body.text.includes('ребёнок'))
 assert(!valid(p,[d],now))
 assert(valid(p,[pair],now))
})
