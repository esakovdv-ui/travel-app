import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searches,rank,pick,draft,valid,expire} from './deals.mjs'
const now=Date.parse('2026-12-17T18:12:34+03:00')
const q=searches(now)[0]
const hotels=[90000,100000,100000,110000,120000,130000].map((price,id)=>({
 hotel:{name:'Example '+id,id:id+1,city:'A',rating:8,stars:5,reviews_count:20},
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
 assert.equal(url.searchParams.get('kidsAges'),'7')
 assert.equal(url.searchParams.get('startDateFrom'),'21.01.2027')
})
