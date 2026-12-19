import fs from 'node:fs'
import {maxCopy} from './windows.mjs'
const token=process.env.CREDENTIALS_DIRECTORY+'/max-token'
export function connected(c){
 return Number.isSafeInteger(c.maxChannelId)&&c.maxChannelId<0&&typeof c.maxName==='string'&&c.maxName.length>0&&fs.existsSync(token)
}
export function copy(b){
 return maxCopy({body:{...b,entities:(b.entities||[]).filter(e=>e.type==='text_link')}}).replace(/utm_source=telegram\b/g,'utm_source=max')
}
export async function publishMax(c,text){
 if(!connected(c)||!text||text.length>4000)throw Error('MAX configuration')
 const r=await fetch('https://platform-api.max.ru/messages?chat_id='+c.maxChannelId,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
  headers:{Authorization:fs.readFileSync(token,'utf8').trim(),'Content-Type':'application/json'},
  body:JSON.stringify({text})})
 const data=await r.json()
 if(!r.ok||!data.message?.body?.mid||data.message.recipient?.chat_id!==c.maxChannelId)throw Error('MAX receipt')
 return data.message.body.mid
}
