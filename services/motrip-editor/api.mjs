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

export async function uploadPreview(owner,photo,caption,rows){
 const form=new FormData()
 form.set('chat_id',String(owner))
 form.set('photo',new Blob([photo],{type:'image/jpeg'}),'motrip.jpg')
 form.set('caption',caption)
 form.set('reply_markup',JSON.stringify({inline_keyboard:rows}))
 const token=fs.readFileSync(process.env.CREDENTIALS_DIRECTORY+'/token','utf8').trim()
 const res=await fetch('https://api.telegram.org/bot'+token+'/sendPhoto',
   {method:'POST',body:form,signal:AbortSignal.timeout(35000),redirect:'error'})
 const data=await res.json()
 if(!data.ok||!data.result.photo?.length)throw Error('Photo rejected')
 return data.result
}
