import fs from 'node:fs'
export const dir='/var/lib/motrip-editor/'
export async function api(method,body={}){
 const key=fs.readFileSync(process.env.CREDENTIALS_DIRECTORY+'/token','utf8').trim()
 const r=await fetch('https://api.telegram.org/bot'+key+'/'+method,{redirect:'error',method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(38000)}).catch(()=>null)
 if(!r)throw Error('Network')
 const data=await r.json().catch(()=>({}))
 if(!data.ok)throw Error('Telegram '+r.status)
 return data.result
}
