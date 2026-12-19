import test from 'node:test'
import assert from 'node:assert/strict'
import {sameSale,weekend} from './campaign.mjs'
import {copy,connected,publishMax} from './social.mjs'
test('price check includes both meals, date and hotel',()=>{
 const a={key:'spb',start:'2027-01-15',link:'/hotels/1',prices:[100,200]}
 assert.ok(sameSale(a,structuredClone(a)))
 for(const b of [null,{...a,start:'2027-01-16'},{...a,link:'/hotels/2'},{...a,prices:[100,210]}])assert.ok(!sameSale(a,b))
 assert.equal(weekend(Date.parse('2026-12-19T10:00Z')),'2027-01-01')
})
test('MAX retains deep links, changes attribution and fails closed',async()=>{
 const b={text:'Цена',entities:[{type:'text_link',offset:0,length:4,url:'https://motrip.ru/?utm_source=telegram'}]}
 assert.match(copy(b),/utm_source=max/)
 assert.match(b.entities[0].url,/telegram/)
 assert.equal(connected({}),false)
 await assert.rejects(publishMax({},'hello'))
})
