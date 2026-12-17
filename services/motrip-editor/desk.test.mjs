import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,pulse,custom} from './desk.mjs'
const now=Date.parse('2026-12-17T17:00:00Z'),day='2026-12-17'
test('seven stable dates, held and sent drafts excluded, gaps refilled',()=>{
 const items=['guide','poll','game','budget','hotel','putesha','story','author','hotel'].map((kind,i)=>({kind,id:'a'+i}))
 const s={posts:{}}
 const slots=plan(items,s,now)
 assert.deepEqual(slots.map(r=>r[1]),items.slice(0,7).map(p=>p.id))
 s.plan=Object.fromEntries(slots)
 s.posts.a0={status:'Отправлено'};s.posts.a4={status:'Отложено'}
 const next=plan(items,s,now)
 assert.equal(new Set(next.map(r=>r[1])).size,7)
 assert.deepEqual(next[1],slots[1])
 assert(!next.some(([,id])=>['a0','a4'].includes(id)))
 assert.deepEqual(plan(items,s,now+4*3600000)[0],slots[1])
 assert.deepEqual(plan([],s,now),[])
})
test('only comparable daily observations with six hotels or more',()=>{
 const h={[day]:{}}
 const add=(id,price,stars=5)=>h[day][JSON.stringify(['Moscow','EG','Hurghada','2027-01-21','2027-01-28',id,stars,'package',2,1,7,'AI'])]=price
 for(let i=1;i<=5;i++)add(i,i*100)
 add(7,1,4)
 assert.equal(pulse(h,now,'@test'),null)
 add(6,600)
 assert.match(pulse(h,now,'@test').body.text,/Хургада — 350 ₽/)
 assert.equal(pulse(h,now+86400000,'@test'),null)
})
test('author text stays plain and bounded',()=>{
 assert.equal(custom('   '),null)
 assert.equal(custom('x'.repeat(3901)),null)
 assert.deepEqual(custom(' Test ','@test','abc').body,{chat_id:'@test',text:'Test'})
})
test('pulse keeps pair and family samples separate',()=>{
 const h={[day]:{}}
 for(let i=1;i<=6;i++)for(const kids of [0,1])h[day][JSON.stringify(['Moscow','EG','Hurghada','2027-01-21','2027-01-28',i,5,'package',2,kids,kids?7:null,'AI'])]=kids?500:300
 const t=pulse(h,now,'@test').body.text
 assert.match(t,/на двоих[\s\S]*300 ₽[\s\S]*на троих[\s\S]*500 ₽/)
})
