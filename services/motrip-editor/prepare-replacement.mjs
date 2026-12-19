// One-time operator migration. Only creates a private review batch.
import fs from 'node:fs'
import {dir} from './api.mjs'
import {campaign,art} from './campaign.mjs'
const read=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const state=read('state')
if(state.replacedDec19||state.aiDay!=='2026-12-19'||state.paused||read('config').channel!=='@moitravels')throw Error('Different edition')
const posts=await Promise.all(['sochi','spb'].map(key=>campaign(key,'2027-01-15','@moitravels')))
for(const p of posts){
 if(!p||p.body.text.length>1024)throw Error('Unavailable')
 await art(p);await art(p,true)
 console.log(p.title,p.sale.prices)
}
const ref=fs.statSync(dir+'state.json')
const tmp=dir+'replacement.'+process.pid
fs.writeFileSync(tmp,JSON.stringify(posts),{flag:'wx',mode:0o600})
fs.chownSync(tmp,ref.uid,ref.gid)
fs.linkSync(tmp,dir+'replacement.json')
fs.unlinkSync(tmp)
