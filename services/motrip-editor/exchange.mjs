// Fixed local operator commands. No bot token, publish operation or user-supplied paths.
import fs from 'node:fs'
import {issue} from './writer.mjs'
import {dir} from './api.mjs'
import {analyze} from './audience.mjs'
import {moscow} from './dates.mjs'
import {pulse} from './desk.mjs'
const read=(name,def)=>fs.existsSync(dir+name)?JSON.parse(fs.readFileSync(dir+name)):def
const s=read('state.json'),now=Date.now(),day=moscow(now).slice(0,10)
const drafts=s.aiDrafts||[],file=dir+'edition.json'
const paused=!!(s.paused||s.radarOff||s.aiOff)
const status={day,paused,queued:fs.existsSync(file),accepted:s.aiDay===day,delivered:s.aiDelivered===day}
switch(process.argv[2]){
 case 'status':console.log(JSON.stringify(status));break
 case 'brief':{
   const metrics=analyze(read('audience.json',{}),now)
   console.log(JSON.stringify({...status,signals:metrics.signal,stats:metrics.text,
    market:s.brief,prices:pulse(read('prices.json',{}),now,'@moitravels')?.body.text,
    recent:drafts.map(p=>({title:p.title,state:s.posts[p.id]?.status||'Черновик'}))}))
   break
 }
 case 'submit':{
   if(paused||status.accepted||status.queued)throw Error('Paused or existing edition')
   const data=fs.readFileSync(0,'utf8')
   if(data.length>8000)throw Error('Too long')
   issue(JSON.parse(data),now,'@moitravels',drafts)
   const tmp=file+'.'+process.pid
   const ref=fs.statSync(dir+'state.json')
   fs.writeFileSync(tmp,data,{mode:0o600,flag:'wx'})
   try{
     fs.chownSync(tmp,ref.uid,ref.gid)
     fs.linkSync(tmp,file)
   }finally{fs.unlinkSync(tmp)}
   console.log('Queued for private review')
   break
 }
 default:throw Error('Use brief, submit or status')
}
