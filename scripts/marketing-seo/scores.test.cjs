const assert = require('node:assert/strict')
const vm = require('node:vm')
const js = require('node:fs').readFileSync(__dirname+'/seo.js','utf8')
const ctx = {}
vm.runInNewContext(js.slice(0,js.indexOf('let seoSecond=')),ctx)
const first={path:'/',status:200,canon:true,allowed:true,h1:['Welcome'],
 title:['A'.repeat(66)],description:['short'],links:['/a']}
const second={...first,path:'/a',links:['/'],title:['Page'],description:['other']}
const audit=()=>ctx.seoAudit({rows:[first,second],time:0})
assert.equal(audit().warn,1)
assert.equal(audit().tech.percent,'100%')
assert.equal(audit().content.percent,'100%')
first.canon=false
assert.equal(audit().tech.percent,'87,5%')
assert.equal(audit().content.percent,'100%')
second.h1=[]
assert.equal(audit().content.percent,'83,3%')
assert.equal(audit().tech.percent,'87,5%')
assert.equal(ctx.seoTopTen({}),'—')
assert.equal(ctx.seoTopTen({queries:[['x',11]],dates:['2026-12-01']}),'0 из 1')
assert.equal(ctx.seoTopTen({queries:[['x',10],['y',10.1],['z',null]],dates:['2026-12-01']}),'1 из 2')
assert.equal(ctx.seoMentions({rows:[]}), '—')
assert.equal(ctx.seoMentions({rows:[['example',false]]}), '0 из 1')
assert.equal(ctx.seoMentions({rows:[['test',true],['example',false]]}), '1 из 2')
