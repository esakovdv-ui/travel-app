import {test} from 'node:test'
import assert from 'node:assert/strict'
import {monday,normalize,match,comparison,unchanged,shortlist,roundup,maxCopy} from './windows.mjs'
const now=Date.parse('2026-12-17T19:00:00Z')
const start='2026-12-21'
function data(n){
 return {complete:true,search_type:'hotel',hotels:[1,2,3].map(id=>({
  hotel:{name:'Тест '+id,id,stars:4,rating:9,reviews_count:22,city:'Центральный район',link:'/hotels/'+id+'-Test'},
  min_price:n,min_price_start_date:n===10000?'2026-12-25':start,min_price_nights:2,bundle_id:'78-RO',
  pansion_prices:{RO:n},cancellation_policy:{kind:'flexible'},surcharge:0,availability:{hotel:'medium'}
 }))}
}
const norm=(a,b)=>match(normalize(a,'spb',start),normalize(b,'spb','2026-12-25'))
test('date shift and comparable inventory only',()=>{
 assert.equal(monday(now),start)
 assert.equal(monday(Date.parse('2026-12-20T14:00:00Z')),'2026-12-28')
 assert.equal(norm(data(8500),data(10000)).length,3)
 assert(!norm(data(8501),data(10000)).length)
 for(const diff of [{surcharge:1},{cancellation_policy:{kind:'strict'}},{min_price_nights:3},{bundle_id:'80-RO'},{availability:{hotel:'n/a'}},{pansion_prices:{BB:8000}}]){
   const a=data(8000)
   Object.assign(a.hotels[0],diff)
   assert.equal(norm(a,data(10000)).length,2)
 }
 assert.throws(()=>norm({...data(8000),complete:false},data(10000)))
})
test('links, channels, identical offers and expiry',()=>{
 const rows=norm(data(8000),data(10000)),items=shortlist(rows).map(d=>comparison(d,now,'@test'))
 const p=items[0],g=roundup(items,'@test')
 assert.equal(g.body.entities.length,6)
 for(const item of [g,p]){
  assert(!item.body.text.includes('Перелёт'))
  for(const [i,e] of item.body.entities.entries()){
    const u=new URL(e.url)
    assert.equal(u.searchParams.get('start_date'),i%2?'2026-12-25':start)
    assert.equal(u.searchParams.get('search_type'),'hotel')
    assert.equal(u.searchParams.get('nights'),'2')
    assert.equal(u.searchParams.get('kids'),'0')
    assert(item.body.text.slice(e.offset,e.offset+e.length).length>3)
  }
  assert(!maxCopy(item).includes('utm_source=telegram'))
  assert(maxCopy(item).includes('utm_source=max'))
 }
 assert(unchanged(p,rows,now))
 assert(!unchanged(p,rows,p.until))
 assert(!unchanged(p,norm(data(7999),data(10000)),now))
 assert.equal(roundup([p,p],'@test'),null)
})
