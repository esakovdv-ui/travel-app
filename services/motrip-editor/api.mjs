import fs from 'node:fs'
export const dir='/var/lib/motrip-editor/'
export async function api(method,body={},photos){
 const key=fs.readFileSync(process.env.CREDENTIALS_DIRECTORY+'/token','utf8').trim()
 let payload={headers:{'content-type':'application/json'},body:JSON.stringify(body)}
 if(photos){
   const form=new FormData()
   for(const [k,v] of Object.entries(body))form.set(k,typeof v==='object'?JSON.stringify(v):String(v))
   photos.forEach((b,i)=>form.set('photo'+i,new Blob([b],{type:'image/jpeg'}),i+'.jpg'))
   payload={body:form}
 }
 const r=await fetch('https://api.telegram.org/bot'+key+'/'+method,{redirect:'error',method:'POST',...payload,signal:AbortSignal.timeout(38000)}).catch(()=>null)
 if(!r)throw Error('Network')
 const data=await r.json().catch(()=>({}))
 if(!data.ok){
   const err=Error('Telegram '+r.status)
   if(data.ok===false&&data.error_code===r.status&&[400,403,429].includes(r.status))err.rejected=r.status
   throw err
 }
 return data.result
}
